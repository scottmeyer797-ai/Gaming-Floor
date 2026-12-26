// The fighters themselves: body shapes, clothes, armour and hair.
import { add, mix, sub, norm, cross, dot, len, U, S, I, SI, cone, ell, sphere, box, cyl, torus, plane, cut, at, mx, grow, mirror, flip, bump, stretch } from './sdf.mjs';
import { Figure, lock, join, sheet, fist, sst, clamp, RAD, rnd, reseed } from './figure.mjs';
const { sin, cos, abs, max, min, PI } = Math;
const slab = (y0, y1) => (x, y, z) => max(y0 - y, y - y1);
const spin = (B) => B.armAngle ?? 45 * RAD;

// ---- anatomy shared by all races, driven by a few sizes
export function anatomy(F, o) {
  const { J, B } = F, y = B.y, w = o.w || 1, d = o.d || 1, s = B.shoulder;
  const torso = S(0.07 * w,
    ell([0, y.chest + 0.09, -0.002], [0.148 * w, 0.19, 0.106 * d]),
    mirror(ell([0.066 * w, y.chest + (o.bust ? 0.095 : 0.135), 0.055 * d], o.bust ? [0.058, 0.055, 0.062] : [0.07 * w, 0.055, 0.05 * d])),
    mirror(cone([0, y.neck - 0.035, -0.022], [s * 0.88, y.shoulder - 0.004, -0.012], 0.05 * w, 0.05 * w)),
    ell([0, (y.spine + y.chest) / 2, 0.002], [(o.waist || 0.118) * w, 0.13, (o.waistD || 0.09) * d]),
    ell([0, y.hip - 0.005, -0.006], [(o.hips || 0.142) * w, 0.105, 0.1 * d]),
    mirror(ell([0.06 * w, y.hip - 0.045, -0.045 * d], [0.075 * w, 0.075, 0.065 * d])));
  const r = o.arm || [0.056, 0.043, 0.042, 0.029], q = o.leg || [0.084, 0.056, 0.054, 0.036];
  const arm = S(0.02, sphere(J.arm, r[0] * 1.08), cone(J.arm, J.elbow, r[0], r[1]), cone(J.elbow, mix(J.elbow, J.wrist, 0.35), r[1], r[2] * 1.04), cone(mix(J.elbow, J.wrist, 0.3), J.wrist, r[2] * 1.05, r[3]));
  const calf = add(mix(J.knee, J.ankle, 0.32), [0.004, 0, -0.014]);
  const leg = S(0.03, cone(add(J.thigh, [0, 0.01, 0]), J.knee, q[0], q[1]), cone(J.knee, calf, q[1] * 0.96, q[2]), cone(calf, J.ankle, q[2], q[3]));
  return { torso, arm, leg };
}
export function headShape(F, o = {}) {
  const k = o.scale || 1, P = F.J.head, h = (x, y, z) => [x * k, P[1] + y * k, P[2] + z * k], r = (...v) => v.map(a => a * k), jw = o.jaw || 1, ck = o.cheek || 1;
  const cran = ell(h(0, 0.150, -0.008), r(0.084, 0.093, 0.097));
  const soft = S(0.045 * k, cran, ell(h(0, 0.088, 0.026), r(0.067 * ck, 0.080, 0.064)), cone(h(0, 0.062, 0.034), h(0, o.chinY ?? 0.014, 0.062 + (o.chinZ || 0)), 0.050 * jw * k, (o.chin || 0.0185) * k),
    mirror(cone(h(0.050 * jw, 0.070, 0.004), h(0.012, 0.020, 0.056), 0.026 * k, 0.016 * k)), mirror(ell(h(0.036 * ck, 0.068, 0.050), r(0.029, 0.033, 0.029))));
  const noseTip = h(0, 0.066, 0.1015 + (o.nose || 0));
  const face = S(0.016 * k, cut(soft, mirror(ell(h(0.036, 0.102, 0.112), r(0.027, 0.018, 0.020))), 0.018 * k), cone(h(0, 0.094, 0.086), noseTip, 0.0055 * k, 0.0070 * k * (o.noseW || 1)));
  const ears = o.ears === 'long'
    ? mirror(S(0.012, at(stretch(cone([0, 0, 0], [0.022, 0.118, -0.05], 0.021, 0.0035), [0.55, 1, 1]), h(0.082, 0.088, -0.006), [0, 0, -0.95]), ell(h(0.080, 0.085, -0.004), r(0.012, 0.026, 0.018))))
    : mirror(cut(ell(h(0.0835, 0.090, -0.006), r(0.0115, 0.030, 0.019)), ell(h(0.097, 0.093, 0.002), r(0.012, 0.020, 0.011)), 0.006));
  return { h, k, cran, soft, face, ears };
}
function headPart(F, H, neckR, o = {}) {
  const { J, B } = F, z = J.head[2], neck = cone([0, B.y.neck - 0.05, -0.022], [0, J.head[1] + 0.045 * H.k, z - 0.006], neckR * 1.12, neckR);
  const skin = F.body({ arms: false });
  F.solid('skin', H.face, [-0.13 * H.k, J.head[1] - 0.03, z - 0.13 * H.k], [0.13 * H.k, J.head[1] + 0.27 * H.k, z + 0.15 * H.k], 0.0034 * H.k, o.tris || 2600, F.rigid('head'), { face: true, normalFrom: H.soft, normalEps: 0.012 * H.k });
  F.solid('skin', H.ears, [-0.24 * H.k, J.head[1] + 0.02, z - 0.12 * H.k], [0.24 * H.k, J.head[1] + 0.24 * H.k, z + 0.06 * H.k], 0.003 * H.k, 700, F.rigid('head'));
  F.solid('skin', neck, [-0.13 * H.k, B.y.neck - 0.13, -0.15], [0.13 * H.k, J.head[1] + 0.06, 0.12 + z], 0.006, 500, skin);
  return skin;
}
// hair grows from a point on the skull given by angles (az 0 = forehead, 90 = left ear, 180 = back)
export function scalp(H, az, el, lift = 0.004) {
  const a = az * RAD, e = el * RAD, n = [sin(a) * cos(e), sin(e), cos(a) * cos(e)], c = H.h(0, 0.150, -0.008), r = [0.084, 0.093, 0.097].map(v => v * H.k + lift);
  const q = 1 / Math.sqrt((n[0] / r[0]) ** 2 + (n[1] / r[1]) ** 2 + (n[2] / r[2]) ** 2);
  return { p: add(c, n, q), n, c };
}
function cap(F, H, mat, o = {}) {
  const A = H.h(0, o.lineY ?? 0.196, 0.070), n = norm([0, -(o.lean ?? 0.40), 0.92]);
  const face = plane(n, dot(n, A)), low = plane([0, 1, 0], H.h(0, o.low ?? 0.028, 0)[1]);
  const f = (x, y, z) => max(H.cran(x, y, z) - 0.0085 * H.k, face(x, y, z), -low(x, y, z));
  F.solid(mat, f, H.h(-0.12, 0, -0.13), H.h(0.12, 0.27, 0.11), 0.005 * H.k, 900, F.rigid('head'));
}
const hairSkin = (F, chain, stiff = 1.5) => { const ids = [F.byName.head, ...chain], n = ids.length - 1; return (p, uv) => { const t = Math.pow(clamp(uv ? uv[0] : 1, 0, 1), stiff) * n, i = min(n - 1, Math.floor(t)), f = t - i; return n ? new Map([[ids[i], 1 - f], [ids[i + 1], f]]) : new Map([[ids[0], 1]]); }; };

// skirt or coat tails: spring chains around the waist, cloth between them
function skirt(F, o) {
  const { y0, y1, r0, r1, z0 = 0, angles, bones = 3, mat, trim, name = 'tail', arcs, flute = 0.012 } = o;
  const prof = (az, v) => { const a = az * RAD, w = Math.pow(max(0, v), 0.85), rx = r0[0] + (r1[0] - r0[0]) * w, rz = r0[1] + (r1[1] - r0[1]) * w, f = 1 + flute * 6 * v * sin(a * 7 + 0.6); return [sin(a) * rx * f, y0 + (y1 - y0) * v * (o.hem ? o.hem(az) : 1), z0 + cos(a) * rz * f - 0.02 * v]; };
  const ids = angles.map((az, i) => F.chain(name + i + '_', 'hips', Array.from({ length: bones + 1 }, (_, k) => prof(az, k / bones)), { kind: 'cloth' }));
  const skin = (p, uv) => {
    const az = uv[0], t = clamp(uv[1], 0, 0.999) * bones; let i = 0; while (i < angles.length - 2 && az > angles[i + 1]) i++;
    const f = sst(0, 1, (az - angles[i]) / (angles[i + 1] - angles[i])), b = Math.floor(t), g = t - b, out = new Map(), put = (k, w) => out.set(k, (out.get(k) || 0) + w);
    for (const [c, w] of [[i, 1 - f], [i + 1, f]]) { const prev = b === 0 ? F.byName.hips : ids[c][b - 1], blend = sst(0, 0.5, g); put(prev, w * (1 - blend)); put(ids[c][b], w * blend); }
    return out;
  };
  for (const [a0, a1] of arcs) {
    const fn = (u, v) => prof(u, v), n = Math.max(3, Math.round((a1 - a0) / 11));
    const wrapUV = m => m;
    F.raw(mat, wrapUV(sheet(fn, n, 9, o.thick || 0.011, { u: [a0, a1], flip: true })), skin);
    if (trim) {
      F.raw(trim, sheet(fn, n, 1, 0.017, { u: [a0, a1], v: [0.925, 1.012], flip: true }), skin);
      for (const [b0, b1] of [[a0 - 0.6, a0 + 5], [a1 - 5, a1 + 0.6]]) F.raw(trim, sheet(fn, 1, 9, 0.016, { u: [b0, b1], v: [0, 1.005], flip: true }), skin);
    }
  }
}
// a ribbon that hangs and flies: scarf ends, sashes, headbands
function ribbon(F, name, parent, mat, pts, width, o = {}) {
  const ids = F.chain(name, parent, pts, { kind: 'ribbon', ...o.spring }), n = pts.length - 1, pid = F.byName[parent];
  const curve = t => { const s = clamp(t, 0, 1) * n, i = min(n - 1, Math.floor(s)), f = s - i, a = pts[max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[min(n, i + 2)]; return [0, 1, 2].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
  const X = o.across || [1, 0, 0];
  const fn = (u, v) => { const p = curve(v), w = width * (o.taper ? o.taper(v) : 0.75 + 0.35 * v), c = (u - 0.5) * w; return [p[0] + X[0] * c, p[1] + X[1] * c - (o.notch ? abs(u - 0.5) * -o.notch * sst(0.8, 1, v) : 0), p[2] + X[2] * c + sin(u * PI) * 0.012]; };
  const skin = (p, uv) => { const t = clamp(uv[1], 0, 0.999) * n, i = Math.floor(t), f = sst(0, 0.6, t - i); return new Map([[i ? ids[i - 1] : pid, 1 - f], [ids[i], f]]); };
  F.raw(mat, sheet(fn, o.nu || 3, n * 3, o.thick || 0.009, { flip: true }), skin);
  if (o.trim) F.raw(o.trim, sheet(fn, o.nu || 3, 1, (o.thick || 0.009) + 0.005, { v: [o.trimAt || 0.9, 0.95], flip: true }), skin);
}
const ring = (F, c, ang, r, h, round = 0.006) => at(cyl(r, h, round), c, [0, 0, ang]);

// ---- wardrobe pieces that fit any body
const along = (a, dir) => (x, y, z) => dot(sub([x, y, z], a), dir);
function gloves(F, mat, o = {}) {
  const { J, B } = F, k = B.hand, r = Math.max(abs(J.grip[0]), 0.3) + 0.12 * k, y0 = J.grip[1] - 0.11 * k, y1 = J.wrist[1] + 0.10 * k;
  F.solid(mat, mirror(fist(J, 1.03 * k, o.fat || 1)), [-r, y0, -0.09 * k], [r, y1, 0.09 * k], 0.0037 * k, o.tris || 2600, F.body(), { normalEps: 0.0016 * k });
  if (o.cuff) F.solid(o.cuff, mirror(cone(add(J.wrist, J.fdir, -0.058 * k), add(J.wrist, J.fdir, 0.004), 0.043 * k * (o.flare || 1), 0.032 * k)), [-r, y0, -0.09 * k], [r, y1 + 0.06 * k, 0.09 * k], 0.0055 * k, 500, F.body());
}
function trousers(F, mat, A, o = {}) {
  const { J, B } = F, k = o.k || 1, h = B.y.hip, x = J.thigh[0], kn = J.knee, top = o.top ?? kn[1] - 0.05 * k, end = o.end ?? top - 0.12 * k;
  const f = mirror(S(0.045 * k, I(grow(A.torso, 0.009), slab(h - 0.155, h + 0.065)), cone([x - 0.008, h - 0.035, -0.004], [kn[0] + 0.004, kn[1] + 0.055, 0.010], (o.r0 || 0.092) * k, (o.r1 || 0.076) * k), ell([kn[0] + 0.003, top, 0.004], [(o.bulge || 0.082) * k, 0.085 * k, (o.bulge || 0.082) * k * 1.02])));
  F.solid(mat, I(bump(f, (a, b, c) => 0.0035 * sin(b * 95 + abs(a) * 30 + c * 22) * sst(kn[1] + 0.11, kn[1] - 0.03, b)), slab(end, h + 0.045)), [-0.30 * k, end - 0.04, -0.22 * k], [0.30 * k, h + 0.08, 0.22 * k], 0.0085 * Math.sqrt(k), o.tris || 1800, F.body({ legs: true }));
}
function boots(F, m, o = {}) {
  const { J, B } = F, k = o.k || 1, f = B.foot, x = J.knee[0], ay = J.ankle[1], top = o.top ?? J.knee[1] - 0.105, q = f, skin = F.body({ legs: true });
  const calf = o.slim ? [0.055, 0.046] : [0.062, 0.066];
  const s = S(0.022, cone([x, top, 0.002], [x, ay + 0.012, -0.012], (o.r0 || 0.066) * k, (o.r1 || 0.047) * k), cone([x, 0.058 * k, -0.022 * q], [x + 0.006, 0.040 * k, 0.098 * q], 0.047 * k, 0.037 * k), ell([x, (top + ay) / 2 + 0.03, -0.012], [calf[0] * k, 0.10, calf[1] * k]));
  const lo = [-x - 0.12 * k, -0.01, -0.13 * k], hi = [x + 0.12 * k, top + 0.07, 0.17 * q * Math.max(1, k * 0.9) + 0.02];
  F.solid(m.boot, mirror(I(s, slab(0.018, top))), lo, hi, 0.0066 * Math.sqrt(k), o.tris || 1700, skin);
  F.solid(m.sole, mirror(I(grow(s, 0.0065 * k), slab(0.0, 0.0225 * k))), lo, hi, 0.0058 * Math.sqrt(k), 600, skin);
  if (m.cuff) F.solid(m.cuff, mirror(at(bump(cyl((o.cuffR || 0.078) * k, (o.cuffH || 0.021) * k, 0.009 * k), o.fur ? (a, b, c) => -0.010 * k * abs(sin(Math.atan2(a, c) * 7 + b * 30)) : () => 0), [x, top + 0.002, 0.001], [0.08, 0, 0])), lo, hi, 0.006 * Math.sqrt(k), 700, skin);
  if (m.guard) F.solid(m.guard, mirror(cut(I(grow(s, 0.014), slab(ay + 0.047, top - 0.015), (a, b, c) => abs(a - x) - 0.030 * k - 0.09 * (b - ay - 0.04), (a, b, c) => 0.0 - c), grow(s, 0.004))), lo, hi, 0.005 * Math.sqrt(k), 900, skin);
  return s;
}
// ribbons, plates and hair want points on the head: H.h(x, y, z) in head units
const lockSet = (F, H, mat, center) => {
  const L = [], k = H.k, c = center || H.h(0, 0.150, -0.008);
  const put = (ch, az, el, tip, w, o = {}) => { const s = scalp(H, az, el, 0.002), T = H.h(...tip), b = o.via ? H.h(...o.via) : add(add(s.p, s.n, (o.lift ?? 0.030) * k), sub(T, s.p), o.mid ?? 0.42); L.push([ch, lock({ a: add(s.p, s.n, -0.006), b, c: T, w: w * k, center: c, th: o.th ?? 0.42, tip: o.tip ?? 1.7, seg: o.seg, fat: o.fat })]); };
  const free = (ch, a, b, c2, w, o = {}) => L.push([ch, lock({ a, b, c: c2, w, center: o.center || c, th: o.th ?? 0.5, tip: o.tip ?? 1.7, seg: o.seg, fat: o.fat, round: o.round })]);
  const done = () => { for (const ch of new Set(L.map(l => l[0]))) F.raw(mat, join(L.filter(l => l[0] === ch).map(l => l[1])), hairSkin(F, ch)); };
  return { put, free, done };
};
// weights along a chain by position, for thick shapes such as tails and beards
const chainSkin = (F, parent, ids, pts, soft = 1) => p => {
  let best = 0, bd = 1e9, bt = 0; for (let i = 0; i < pts.length - 1; i++) { const d = sub(pts[i + 1], pts[i]), l = dot(d, d), t = clamp(dot(sub(p, pts[i]), d) / l, 0, 1), q = len(sub(p, add(pts[i], d, t))); if (q < bd) { bd = q; best = i; bt = t; } }
  const f = sst(0, 0.7 * soft, bt); return new Map([[best ? ids[best - 1] : F.byName[parent], 1 - f], [ids[best], f]]);
};

// ============================================================ REN, the human swordsman
export function ren(o = {}) {
  const B = o.build || { y: { hip: 0.955, spine: 1.055, chest: 1.185, shoulder: 1.405, neck: 1.452, head: 1.530, knee: 0.505, ankle: 0.088 }, shoulder: 0.172, hipW: 0.088, upper: 0.262, fore: 0.238, hand: 1, foot: 1 };
  const F = new Figure(o.name || 'ren', B), { J } = F, y = B.y, A = anatomy(F, {}), H = headShape(F, o.head || { scale: 1.10, jaw: 0.90, chin: 0.0145, cheek: 0.97 }), an = spin(B);
  F.mat('skin', '#ffdcc2', '#d99a92', { kind: 'skin', rim: 0.5 }).mat('hair', '#2c3350', '#151830', { kind: 'hair', gloss: 1, glow: '#6f8ee0' })
    .mat('shirt', '#3a3d4c', '#22222f').mat('coat', '#2f4a8c', '#1b2657').mat('trim', '#f0c668', '#a9713a', { gloss: 0.6 })
    .mat('scarf', '#e0353c', '#8a1836').mat('pants', '#efe6d4', '#a898ab').mat('leather', '#7b4a2c', '#43223a', { gloss: 0.25 })
    .mat('boot', '#4a3038', '#271828', { gloss: 0.3 }).mat('steel', '#c8d2e2', '#6d7896', { kind: 'metal', gloss: 1 })  .mat('gem', '#ff6a4d', '#b02a2a', { gloss: 1, glow: '#40100a' });
  if (o.colors) for (const p of F.pal) if (o.colors[p.name]) Object.assign(p, o.colors[p.name]);
  const body = F.body({ legs: true }), noLeg = F.body(), torsoLo = [-0.34, 0.86, -0.2], torsoHi = [0.34, 1.56, 0.2];
  headPart(F, H, 0.043);
  // clothes on the upper body
  const neckC = cone([0, y.neck - 0.05, -0.022], [0, y.head + 0.02, -0.008], 0.058, 0.052);
  F.solid('shirt', S(0.02, I(grow(A.torso, 0.003), slab(0.95, 1.47)), I(grow(neckC, 0.005), slab(1.40, 1.505))), torsoLo, torsoHi, 0.0075, 1100, noLeg);
  F.solid('shirt', mirror(I(grow(A.arm, 0.004), (x, yy, z) => -dot(sub([x, yy, z], J.elbow), J.fdir) - 0.07)), [-0.62, 0.9, -0.1], [0.62, 1.4, 0.12], 0.007, 800, noLeg);
  const wedge = (x, yy, z) => max(abs(x) - (0.020 + max(0, yy - 1.0) * 0.30), -z + 0.01, 0.90 - yy) * 0.9;
  const sleeve = mirror(S(0.03, sphere(J.arm, 0.074), cone(J.arm, J.elbow, 0.070, 0.063)));
  const coat0 = S(0.045, grow(A.torso, 0.016), I(sleeve, mirror((x, yy, z) => dot(sub([x, yy, z], J.elbow), J.dir) - 0.004)));
  const coat = cut(I(coat0, slab(0.965, 1.60)), wedge, 0.008);
  F.solid('coat', coat, torsoLo.map((v, i) => i === 0 ? -0.46 : v), torsoHi.map((v, i) => i === 0 ? 0.46 : v), 0.0072, 2600, noLeg);
  F.solid('trim', I(grow(coat, 0.0032), grow(wedge, 0.013), slab(1.03, 1.47)), [-0.25, 0.95, 0], [0.25, 1.52, 0.2], 0.005, 700, noLeg);
  const cuffC = add(J.elbow, J.dir, -0.022);
  F.solid('coat', mirror(ring(F, cuffC, an, 0.077, 0.026, 0.010)), [-0.5, 1.08, -0.1], [0.5, 1.34, 0.1], 0.0065, 700, noLeg);
  F.solid('trim', mirror(ring(F, add(J.elbow, J.dir, -0.052), an, 0.0795, 0.007, 0.004)), [-0.5, 1.08, -0.1], [0.5, 1.34, 0.1], 0.0045, 500, noLeg);
  const collarA = add([0, 0, 0], [0, y.neck - 0.012, -0.012]);
  F.solid('coat', I(at(cut(cyl(0.099, 0.040, 0.008), cyl(0.080, 0.06)), collarA, [0.22, 0, 0]), (x, yy, z) => z - 0.035 - abs(x) * 0.2), [-0.13, 1.38, -0.15], [0.13, 1.53, 0.1], 0.005, 600, noLeg);
  F.solid('coat', cut(I(grow(A.torso, 0.024), slab(0.900, 1.012)), (x, yy, z) => max(abs(x) - 0.052 - (1.0 - yy) * 0.12, -z)), [-0.24, 0.86, -0.2], [0.24, 1.05, 0.2], 0.007, 500, body);
  // belt, strap, pouch
  F.solid('leather', I(grow(A.torso, 0.028), slab(0.990, 1.040)), [-0.24, 0.96, -0.2], [0.24, 1.07, 0.2], 0.006, 600, noLeg);
  F.solid('steel', at(cut(box([0.032, 0.030, 0.010], 0.007), box([0.018, 0.016, 0.02], 0.004)), [0, 1.015, 0.118]), [-0.05, 0.97, 0.09], [0.05, 1.06, 0.15], 0.0035, 260, F.rigid('spine'));
  const strapN = norm([0.72, 0.69, 0]);
  F.solid('leather', I(grow(coat0, 0.0065), (x, yy, z) => abs((x + 0.02) * strapN[0] - (yy - 1.22) * strapN[1] * 0.75) - 0.0155, slab(1.03, 1.44)), torsoLo, torsoHi, 0.006, 700, noLeg);
  F.solid('leather', mirror(at(box([0.030, 0.042, 0.022], 0.010), [0.158, 0.965, 0.045], [0, 1.0, 0])), [-0.23, 0.9, -0.02], [0.23, 1.04, 0.12], 0.0055, 420, F.rigid('hips'));
  // the plate over the heart: takes one killing blow, then breaks (its own group so it can shatter)
  const heart = [0.058, 1.292];
  F.solid('steel', cut(I(grow(coat0, 0.017), (x, yy, z) => { const a = abs(x - heart[0]) / 0.078, b = abs(yy - heart[1]) / 0.092; return (Math.pow(Math.pow(a, 1.5) + Math.pow(b, 1.5), 1 / 1.5) - 1) * 0.07; }, (x, yy, z) => -z), grow(coat0, 0.004)), [-0.06, 1.17, 0.02], [0.18, 1.42, 0.22], 0.0038, 900, F.rigid('chest'), { group: 'plate' });
  F.solid('trim', cut(I(grow(coat0, 0.0205), (x, yy, z) => { const a = abs(x - heart[0]) / 0.078, b = abs(yy - heart[1]) / 0.092, q = Math.pow(Math.pow(a, 1.5) + Math.pow(b, 1.5), 1 / 1.5); return abs(q - 0.93) * 0.07 - 0.005; }, (x, yy, z) => -z), grow(coat0, 0.004)), [-0.06, 1.17, 0.02], [0.18, 1.42, 0.22], 0.0032, 900, F.rigid('chest'), { group: 'plate' });
  F.solid('gem', at(ell([0, 0, 0], [0.017, 0.022, 0.012]), [heart[0], heart[1], 0.150]), [0.02, 1.25, 0.11], [0.1, 1.33, 0.18], 0.003, 200, F.rigid('chest'), { group: 'plate' });
  // shoulder guard, three overlapping plates on the left
  const lame = (t, r, k) => { const c = add(add(J.arm, J.dir, t), [0.006, 0.010, 0]); return I(cut(ell(c, [r, r * 0.92, r * 1.02]), ell(add(c, [-0.010, -0.012, 0]), [r - 0.004, r * 0.9 - 0.004, r - 0.002])), (x, yy, z) => -(dot(sub([x, yy, z], c), norm([0.62, 0.78, 0])) - k)); };
  const onArm = p => new Map([[F.byName.armL, 0.62], [F.byName.clavL, 0.38]]);
  const box1 = [[0.08, 1.22, -0.13], [0.36, 1.53, 0.13]];
  if (!o.plain) { F.solid('steel', U(lame(0.085, 0.092, 0.012), lame(0.040, 0.099, 0.018)), ...box1, 0.0046, 1000, onArm);
  F.solid('steel', lame(-0.006, 0.108, 0.026), ...box1, 0.0046, 700, onArm);
  F.solid('trim', I(grow(lame(-0.006, 0.108, 0.026), 0.0035), (x, yy, z) => { const c = add(add(J.arm, J.dir, -0.006), [0.006, 0.010, 0]); return abs(dot(sub([x, yy, z], c), norm([0.62, 0.78, 0])) - 0.031) - 0.0065; }), ...box1, 0.004, 700, onArm); }
  // hands and forearms
  const hands = mirror(fist(J, 1.03));
  F.solid('leather', hands, [-0.66, 0.86, -0.08], [0.66, 1.12, 0.08], 0.0036, 3000, noLeg, { normalEps: 0.0016 });
  F.solid('leather', mirror(cone(add(J.wrist, J.fdir, -0.055), add(J.wrist, J.fdir, 0.004), 0.043, 0.032)), [-0.6, 0.94, -0.08], [0.6, 1.16, 0.08], 0.0055, 500, noLeg);
  F.solid('steel', flip(I(grow(A.arm, 0.017), (x, yy, z) => { const t = dot(sub([x, yy, z], J.elbow), J.fdir); return max(0.045 - t, t - 0.185); }, (x, yy, z) => 0.2 * abs(x - 0.45) - (z + 0.03))), [-0.58, 0.98, -0.08], [-0.36, 1.24, 0.09], 0.0048, 600, noLeg);
  // legs
  const pants = mirror(S(0.045, I(grow(A.torso, 0.009), slab(0.80, 1.02)), cone([0.080, 0.92, -0.004], [0.104, 0.56, 0.010], 0.092, 0.076), ell([0.103, 0.455, 0.004], [0.082, 0.085, 0.084])));
  F.solid('pants', I(bump(pants, (x, yy, z) => 0.0035 * sin(yy * 95 + abs(x) * 30 + z * 22) * sst(0.62, 0.48, yy)), slab(0.385, 1.0)), [-0.24, 0.34, -0.18], [0.24, 1.03, 0.18], 0.0085, 2000, body);
  const boot = S(0.022, cone([0.104, 0.40, 0.002], [0.104, 0.10, -0.012], 0.066, 0.047), cone([0.104, 0.058, -0.022], [0.110, 0.040, 0.098], 0.047, 0.037), ell([0.104, 0.30, -0.012], [0.062, 0.10, 0.066]));
  const legs1 = [[-0.21, -0.01, -0.13], [0.21, 0.46, 0.17]];
  F.solid('boot', mirror(I(boot, slab(0.018, 0.40))), ...legs1, 0.0066, 1900, body);
  F.solid('leather', mirror(I(grow(boot, 0.0065), slab(0.0, 0.0225))), ...legs1, 0.0055, 600, body);
  F.solid('leather', mirror(at(cyl(0.078, 0.021, 0.009), [0.104, 0.402, 0.001], [0.08, 0, 0])), ...legs1, 0.006, 600, body);
  F.solid('steel', mirror(cut(I(grow(boot, 0.014), slab(0.135, 0.385), (x, yy, z) => abs(x - 0.104) - 0.030 - 0.09 * (yy - 0.13), (x, yy, z) => 0.0 - z), grow(boot, 0.004))), ...legs1, 0.005, 900, body);
  // scarf
  if (!o.plain) {
  const fold = f => bump(f, (x, yy, z) => 0.0035 * sin(Math.atan2(x, z) * 8 + yy * 120));
  F.solid('scarf', fold(S(0.014, at(torus(0.079, 0.031, 1, 1.02), [0, 1.462, -0.006], [0.20, 0, 0.06]), at(torus(0.090, 0.030, 1.05, 1.02), [0, 1.428, 0.0], [0.26, 0, -0.10]), ell([0.012, 1.404, 0.088], [0.052, 0.036, 0.030]))), [-0.17, 1.34, -0.16], [0.17, 1.54, 0.17], 0.0058, 1500, p => F.torso(p));
  ribbon(F, 'scarfA', 'chest', 'scarf', [[0.050, 1.440, -0.108], [0.070, 1.34, -0.150], [0.080, 1.22, -0.162], [0.086, 1.09, -0.168], [0.090, 0.96, -0.172], [0.094, 0.83, -0.176]], 0.098, { trim: 'trim', across: [0.94, 0, -0.34] });
  ribbon(F, 'scarfB', 'chest', 'scarf', [[-0.012, 1.445, -0.112], [-0.020, 1.34, -0.156], [-0.026, 1.23, -0.170], [-0.030, 1.12, -0.176], [-0.034, 1.01, -0.180]], 0.090, { trim: 'trim', across: [0.96, 0, 0.28] });
  }
  // coat tails
  const angs = [24, 62, 102, 142, 172];
  skirt(F, { y0: 1.018, y1: 0.47, r0: [0.163, 0.128], r1: [0.268, 0.240], angles: [...angs, ...angs.map(a => 360 - a).reverse()], arcs: [[22, 173], [187, 338]], mat: 'coat', trim: 'trim', hem: az => 1 + 0.10 * cos(az * RAD) * -1 });
  // hair
  if (o.hair) { o.hair(F, H, A, noLeg); F.meta = { eye: H.h(0, 0.102, 0.10), faceBox: [-0.1 * H.k, J.head[1] - 0.012 * H.k, 0.2 * H.k, 0.2 * H.k], headCenter: H.h(0, 0.150, -0.008), headR: 0.1 * H.k, height: 1.80 }; return F; }
  reseed(11); cap(F, H, 'hair');
  const c = H.h(0, 0.150, -0.008), k = H.k;
  const bang = F.chain('bang', 'head', [H.h(0, 0.215, 0.085), H.h(0, 0.120, 0.120)], { kind: 'hair' }), sideL = F.chain('sideL', 'head', [H.h(0.082, 0.16, 0.04), H.h(0.088, 0.03, 0.045)], { kind: 'hair' }), sideR = F.chain('sideR', 'head', [H.h(-0.082, 0.16, 0.04), H.h(-0.088, 0.03, 0.045)], { kind: 'hair' });
  const top = F.chain('top', 'head', [H.h(0, 0.23, -0.05), H.h(0, 0.33, -0.17)], { kind: 'hair' }), nape = F.chain('nape', 'head', [H.h(0, 0.08, -0.09), H.h(0, -0.03, -0.15)], { kind: 'hair' });
  const L = [], put = (ch, az, el, tip, w, o2 = {}) => { const s = scalp(H, az, el, 0.002), T = H.h(...tip), b = add(add(s.p, s.n, (o2.lift ?? 0.030) * k), sub(T, s.p), o2.mid ?? 0.42); L.push([ch, lock({ a: add(s.p, s.n, -0.006), b, c: T, w: w * k, center: c, th: o2.th ?? 0.42, tip: o2.tip ?? 1.7, seg: o2.seg })]); };
  // front: five locks falling between and beside the eyes
  put(bang, -2, 60, [0.010, 0.082, 0.124], 0.046, { lift: 0.040 }); put(bang, 20, 58, [0.046, 0.108, 0.117], 0.050, { lift: 0.038 }); put(bang, -24, 58, [-0.040, 0.100, 0.119], 0.052, { lift: 0.038 });
  put(bang, 42, 52, [0.084, 0.100, 0.088], 0.052, { lift: 0.034 }); put(bang, -44, 52, [-0.082, 0.104, 0.091], 0.050, { lift: 0.034 }); put(bang, 8, 64, [0.026, 0.125, 0.126], 0.036, { lift: 0.048 }); put(bang, -14, 62, [-0.020, 0.118, 0.128], 0.034, { lift: 0.050 });
  put(sideL, 68, 34, [0.096, 0.028, 0.050], 0.050, { lift: 0.026 }); put(sideR, -68, 34, [-0.096, 0.028, 0.050], 0.050, { lift: 0.026 }); put(sideL, 84, 28, [0.108, 0.050, 0.008], 0.052, { lift: 0.028 }); put(sideR, -84, 28, [-0.108, 0.050, 0.008], 0.052, { lift: 0.028 });
  // crown and back: wind-swept spikes
  for (const [el, n, up, back, L0, w] of [[74, 5, 0.085, 0.075, 1.05, 0.068], [54, 8, 0.058, 0.090, 1.12, 0.070], [32, 9, 0.016, 0.090, 1.12, 0.070], [10, 9, -0.030, 0.070, 1.05, 0.064]])
    for (let i = 0; i < n; i++) {
      const az = 78 + (204 / (n - 1)) * i + (rnd() - 0.5) * 14, s = scalp(H, az, el), q = sub(s.p, H.h(0, 0, 0)).map(v => v / k), l = L0 * (0.85 + rnd() * 0.4);
      put(el > 20 ? top : nape, az, el, [q[0] + s.n[0] * 0.062 * l + (rnd() - 0.5) * 0.02, q[1] + up * l + (rnd() - 0.5) * 0.02, q[2] + s.n[2] * 0.045 * l - back * l], w * (0.95 + rnd() * 0.25), { lift: 0.020, tip: 1.05, mid: 0.36 });
    }
  for (let i = 0; i < 6; i++) put(nape, 128 + i * 21, -16, [sin((128 + i * 21) * RAD) * 0.092, -0.022 - rnd() * 0.022, -0.088 - rnd() * 0.03], 0.050, { lift: 0.022 });
  put(top, 10, 80, [0.052, 0.292, 0.030], 0.052, { lift: 0.045, tip: 1.05 }); put(top, -16, 78, [-0.060, 0.286, 0.012], 0.054, { lift: 0.045, tip: 1.05 }); put(top, -4, 84, [0.012, 0.306, -0.030], 0.058, { lift: 0.045, tip: 1.05 });
  for (const ch of new Set(L.map(l => l[0]))) F.raw('hair', join(L.filter(l => l[0] === ch).map(l => l[1])), hairSkin(F, ch));
  F.meta = { eye: H.h(0, 0.102, 0.10), faceBox: [-0.1 * k, J.head[1] - 0.012 * k, 0.2 * k, 0.2 * k], headCenter: H.h(0, 0.150, -0.008), headR: 0.1 * k, height: 1.80 };
  return F;
}

// ============================================================ SYLWEN, the elf duelist
export function sylwen() {
  const B = { y: { hip: 0.955, spine: 1.045, chest: 1.165, shoulder: 1.365, neck: 1.412, head: 1.490, knee: 0.505, ankle: 0.085 }, shoulder: 0.140, hipW: 0.080, upper: 0.250, fore: 0.228, hand: 0.88, foot: 0.90, thick: 0.86 };
  const F = new Figure('sylwen', B), { J } = F, y = B.y, A = anatomy(F, { w: 0.86, d: 0.92, bust: 1, waist: 0.094, waistD: 0.082, hips: 0.158, arm: [0.041, 0.032, 0.032, 0.022], leg: [0.078, 0.047, 0.048, 0.029] });
  const H = headShape(F, { scale: 1.08, jaw: 0.76, chin: 0.0110, cheek: 0.93, chinY: 0.021, ears: 'long' }), k = H.k, body = F.body({ legs: true }), noLeg = F.body(), an = spin(B);
  F.mat('skin', '#ffe7d8', '#e0a3a6', { kind: 'skin', rim: 0.5 }).mat('hair', '#eceffb', '#a3a8d8', { kind: 'hair', gloss: 1, glow: '#ffffff' })
    .mat('white', '#f8f4ee', '#b1a6c8').mat('green', '#1fa67a', '#125766').mat('deep', '#23504f', '#12293a').mat('gold', '#f6d987', '#b07e46', { gloss: 0.8 })
    .mat('silver', '#e6eef6', '#8b98b6', { kind: 'metal', gloss: 1 }).mat('gem', '#4df0a8', '#1a9a78', { gloss: 1, glow: '#0c3a28' });
  headPart(F, H, 0.035);
  const lo = [-0.30, 0.86, -0.2], hi = [0.30, 1.52, 0.2];
  F.solid('skin', S(0.02, I(A.torso, slab(1.24, 1.43)), mirror(I(A.arm, (a, b, c) => along(J.elbow, J.dir)(a, b, c) - 0.02))), [-0.42, 1.10, -0.14], [0.42, 1.46, 0.16], 0.0062, 1500, noLeg);
  // bodice, corset, collar
  const bod = cut(I(grow(A.torso, 0.006), slab(0.92, 1.345)), mirror(sphere([J.arm[0] + 0.004, J.arm[1] + 0.012, 0], 0.070)), 0.01);
  F.solid('white', bod, lo, hi, 0.0062, 1500, noLeg);
  const topEdge = (a, b, c) => b - (1.142 + 0.030 * cos(Math.atan2(a, c) * 2) * -1 + 0.012);
  F.solid('green', I(grow(A.torso, 0.013), (a, b, c) => max(0.965 - b, topEdge(a, b, c))), lo, hi, 0.0062, 1100, noLeg);
  F.solid('gold', I(grow(A.torso, 0.0165), (a, b, c) => abs(topEdge(a, b, c)) - 0.0065), lo, hi, 0.0048, 700, noLeg);
  for (const h of [1.115, 1.075, 1.035]) F.solid('gold', I(grow(A.torso, 0.0165), (a, b, c) => max(abs(b - h - abs(a) * 0.35) - 0.0038, abs(a) - 0.034, -c)), [-0.07, 0.98, 0.02], [0.07, 1.16, 0.16], 0.0036, 160, noLeg);
  const neckC = cone([0, y.neck - 0.04, -0.018], [0, y.head + 0.02, -0.006], 0.044, 0.039);
  F.solid('green', S(0.02, I(grow(neckC, 0.006), slab(1.385, 1.462)), I(grow(A.torso, 0.009), (a, b, c) => max(1.335 - b + abs(a) * 0.55, b - 1.43))), lo, hi, 0.0056, 900, noLeg);
  F.solid('gold', at(torus(0.0485, 0.0055), [0, 1.462, -0.010], [0.08, 0, 0]), [-0.08, 1.43, -0.08], [0.08, 1.49, 0.07], 0.004, 360, noLeg);
  F.solid('gem', at(ell([0, 0, 0], [0.012, 0.016, 0.009]), [0, 1.425, 0.052]), [-0.03, 1.39, 0.02], [0.03, 1.46, 0.08], 0.003, 160, noLeg);
  // detached sleeves
  const s0 = add(J.arm, J.dir, 0.105), s1 = add(J.wrist, J.fdir, -0.010), sl = S(0.02, cone(s0, J.elbow, 0.043, 0.042), cone(J.elbow, s1, 0.042, 0.066));
  F.solid('white', mirror(cut(I(sl, (a, b, c) => -along(s0, J.dir)(a, b, c), (a, b, c) => along(s1, J.fdir)(a, b, c)), cone(add(J.elbow, J.fdir, 0.10), add(s1, J.fdir, 0.03), 0.030, 0.066))), [-0.58, 0.90, -0.12], [0.58, 1.38, 0.12], 0.0058, 1700, noLeg);
  F.solid('gold', mirror(I(grow(sl, 0.0035), (a, b, c) => abs(along(s1, J.fdir)(a, b, c) + 0.010) - 0.0065)), [-0.58, 0.90, -0.12], [0.58, 1.20, 0.12], 0.0046, 700, noLeg);
  F.solid('green', mirror(I(grow(sl, 0.0045), (a, b, c) => abs(along(s0, J.dir)(a, b, c) - 0.018) - 0.017)), [-0.40, 1.10, -0.1], [0.40, 1.38, 0.1], 0.0048, 600, noLeg);
  F.solid('green', mirror(I(grow(sl, 0.0045), (a, b, c) => abs(along(s1, J.fdir)(a, b, c) + 0.045) - 0.012)), [-0.58, 0.90, -0.12], [0.58, 1.22, 0.12], 0.0048, 600, noLeg);
  gloves(F, 'deep', { tris: 2300 });
  // legs
  F.solid('deep', mirror(I(S(0.03, grow(A.leg, 0.003), I(grow(A.torso, 0.003), slab(0.84, 1.0))), slab(0.56, 0.99))), [-0.22, 0.52, -0.18], [0.22, 1.02, 0.18], 0.0075, 1000, body);
  boots(F, { boot: 'white', sole: 'gold', cuff: 'gold' }, { top: 0.625, r0: 0.063, r1: 0.036, k: 0.92, slim: 1, cuffR: 0.069, cuffH: 0.011, tris: 1700 });
  F.solid('green', mirror(I(ell([J.knee[0], 0.52, 0.052], [0.036, 0.060, 0.022]), (a, b, c) => -c + 0.02)), [-0.15, 0.44, 0.01], [0.15, 0.60, 0.1], 0.0045, 360, body);
  // skirts: a short white one under a long open green one
  skirt(F, { name: 'under', y0: 0.990, y1: 0.725, r0: [0.140, 0.118], r1: [0.205, 0.188], angles: [0, 52, 104, 156, 208, 260, 312, 360], arcs: [[0, 360]], bones: 1, mat: 'white', trim: 'gold', flute: 0.016 });
  const angs = [44, 78, 112, 146, 173];
  skirt(F, { y0: 1.000, y1: 0.36, r0: [0.147, 0.124], r1: [0.315, 0.315], angles: [...angs, ...angs.map(a => 360 - a).reverse()], arcs: [[42, 174], [186, 318]], mat: 'green', trim: 'gold', flute: 0.014, hem: az => 1 - 0.22 * Math.max(0, cos(az * RAD)) });
  F.solid('gold', I(grow(A.torso, 0.022), slab(0.978, 1.000)), lo, hi, 0.0055, 500, F.rigid('hips'));
  // shoulder leaf and the plate over the heart
  const lf = add(J.arm, [0.010, 0.014, 0]); const onArm = p => new Map([[F.byName.armL, 0.6], [F.byName.clavL, 0.4]]);
  const leaf = (r, dy) => I(cut(ell(add(lf, [0, dy, 0]), [r, r * 0.82, r * 1.15]), ell(add(lf, [-0.012, dy - 0.012, 0]), [r - 0.003, r * 0.80, r * 1.12])), (a, b, c) => -(dot(sub([a, b, c], add(lf, [0, dy, 0])), norm([0.55, 0.83, 0])) - 0.012 - abs(c) * 0.32));
  F.solid('silver', U(leaf(0.074, 0.004), leaf(0.066, -0.026)), [0.05, 1.22, -0.12], [0.26, 1.46, 0.12], 0.0042, 900, onArm);
  const hp = [0.052, 1.262], pl = (a, b) => { const u = abs(a - hp[0]) / 0.052, v = (b - hp[1]) / 0.074; return (Math.pow(Math.pow(u, 1.25) + Math.pow(abs(v), 1.7), 0.62) - 1) * 0.05; };
  const front = (a, b, c) => -c + 0.02;
  F.solid('silver', cut(I(grow(A.torso, 0.020), (a, b) => pl(a, b), front), grow(A.torso, 0.005)), [-0.03, 1.16, 0.02], [0.14, 1.36, 0.20], 0.0036, 800, F.rigid('chest'), { group: 'plate' });
  F.solid('gold', cut(I(grow(A.torso, 0.0235), (a, b) => abs(pl(a, b) + 0.004) - 0.0036, front), grow(A.torso, 0.005)), [-0.03, 1.16, 0.02], [0.14, 1.36, 0.20], 0.0030, 800, F.rigid('chest'), { group: 'plate' });
  F.solid('gem', at(ell([0, 0, 0], [0.012, 0.018, 0.010]), [hp[0], hp[1], 0.146]), [0.02, 1.22, 0.11], [0.09, 1.30, 0.18], 0.0028, 160, F.rigid('chest'), { group: 'plate' });
  // circlet
  F.solid('gold', at(torus(0.0985 * k, 0.0042 * k, 0.91, 1.02), H.h(0, 0.172, -0.004), [0.16, 0, 0]), H.h(-0.12, 0.12, -0.13), H.h(0.12, 0.22, 0.13), 0.0032, 700, F.rigid('head'));
  F.solid('gem', at(ell([0, 0, 0], [0.0085 * k, 0.013 * k, 0.006 * k]), H.h(0, 0.158, 0.0985)), H.h(-0.03, 0.12, 0.07), H.h(0.03, 0.19, 0.13), 0.0024, 160, F.rigid('head'));
  F.solid('gem', mirror(ell(H.h(0.0905, 0.052, 0.002), [0.006, 0.013, 0.006])), H.h(-0.12, 0.02, -0.03), H.h(0.12, 0.09, 0.03), 0.0025, 200, F.rigid('head'));
  // hair: curtain bangs, long front locks, high ponytail to the hips
  reseed(23); cap(F, H, 'hair', { lineY: 0.206, lean: 0.36, low: 0.035 });
  const L = lockSet(F, H, 'hair');
  const bang = F.chain('bang', 'head', [H.h(0, 0.225, 0.080), H.h(0, 0.12, 0.118)], { kind: 'hair' });
  for (const s of [1, -1]) {
    L.put(bang, s * 5, 66, [s * 0.030, 0.108, 0.121], 0.040, { lift: 0.036 }); L.put(bang, s * 18, 62, [s * 0.062, 0.102, 0.110], 0.050, { lift: 0.034 }); L.put(bang, s * 36, 56, [s * 0.086, 0.086, 0.086], 0.052, { lift: 0.030 }); L.put(bang, s * 10, 68, [s * 0.048, 0.128, 0.116], 0.034, { lift: 0.044 });
    const f = q => [s * q[0], q[1], q[2]], P = [H.h(s * 0.084, 0.170, 0.030), f([0.105, 1.560, 0.055]), f([0.112, 1.44, 0.075]), f([0.116, 1.32, 0.092]), f([0.112, 1.20, 0.100])], ch = F.chain('front' + (s > 0 ? 'L' : 'R'), 'head', P, { kind: 'tail', stiff: 13 });
    L.put(ch, s * 62, 40, [s * 0.108, -0.265, 0.086], 0.046, { lift: 0.030, via: [s * 0.122, 0.05, 0.060], seg: 14, tip: 2.6 }); L.put(ch, s * 74, 36, [s * 0.112, -0.205, 0.060], 0.044, { lift: 0.030, via: [s * 0.124, 0.05, 0.036], seg: 13, tip: 2.6 }); L.put(ch, s * 52, 46, [s * 0.098, -0.150, 0.100], 0.034, { via: [s * 0.114, 0.08, 0.090], seg: 12, tip: 2.6 });
  }
  const Pt = [H.h(0, 0.216, -0.088), [0, 1.745, -0.180], [0, 1.650, -0.262], [0, 1.510, -0.300], [0, 1.350, -0.312], [0, 1.180, -0.305], [0, 1.000, -0.285]], tail = F.chain('pony', 'head', Pt, { kind: 'tail' }), sk = chainSkin(F, 'head', tail, Pt), locks = [];
  for (const [x, z, w, end, bx] of [[0, 0, 0.105, 0.95, 0], [0.035, 0.010, 0.085, 1.02, 0.05], [-0.035, 0.010, 0.085, 0.98, -0.05], [0.058, 0.020, 0.066, 1.12, 0.085], [-0.058, 0.020, 0.066, 1.09, -0.085], [0.020, -0.035, 0.080, 1.05, 0.025], [-0.022, -0.035, 0.080, 1.10, -0.025], [0.046, 0.040, 0.050, 1.24, 0.07], [-0.046, 0.040, 0.050, 1.21, -0.07]])
    locks.push(lock({ a: add(Pt[0], [x * 0.35, 0, 0]), b: [bx * 1.3, 1.660 - z * 0.6, -0.42 + z], c: [x * 1.5, end, -0.27 + z * 1.4], w, th: 0.52, center: [0, 1.4, -0.12], seg: 16, tip: 2.6, fat: 0.35 }));
  F.raw('hair', join(locks), sk);
  F.solid('gold', at(torus(0.027, 0.0085), add(Pt[0], [0, 0.006, -0.012]), [1.15, 0, 0]), add(Pt[0], [-0.06, -0.05, -0.06]), add(Pt[0], [0.06, 0.06, 0.05]), 0.0036, 400, F.rigid('head'));
  L.done();
  F.meta = { eye: H.h(0, 0.102, 0.10), faceBox: [-0.1 * k, J.head[1] - 0.012 * k, 0.2 * k, 0.2 * k], headCenter: H.h(0, 0.150, -0.008), headR: 0.1 * k, height: 1.76 };
  return F;
}

// ============================================================ ALDEN, the old master who trains you
export function alden() {
  return ren({
    name: 'alden', plain: true, head: { scale: 1.09, jaw: 1.0, chin: 0.020, cheek: 0.96, nose: 0.004 },
    colors: { hair: { c: '#c9ced8', s: '#7b7f9c', glow: '#ffffff' }, coat: { c: '#3f6b52', s: '#1f3b3f' }, trim: { c: '#cdb98a', s: '#80664e' }, shirt: { c: '#54443e', s: '#2c222a' }, pants: { c: '#6a6470', s: '#3b374c' }, skin: { c: '#f3c7a6', s: '#c08078' }, gem: { c: '#8fd0a0', s: '#3c7f62', glow: '#0a2016' }, scarf: { c: '#d8cdb4', s: '#8d8092' } },
    hair(F, H, A, skin) {
      const { J } = F, y = F.B.y; F.mat('beard', '#c9ced8', '#7b7f9c', { kind: 'hair', gloss: 0.4, glow: '#ffffff' });
      F.solid('scarf', S(0.012, at(torus(0.076, 0.022, 1, 1.0), [0, 1.462, -0.008], [0.24, 0, 0.05]), at(torus(0.088, 0.020, 1.05, 1.02), [0, 1.436, 0.0], [0.30, 0, -0.06])), [-0.17, 1.36, -0.16], [0.17, 1.54, 0.17], 0.0058, 1000, p => F.torso(p));
      reseed(5); cap(F, H, 'hair', { lineY: 0.190, lean: 0.40, low: 0.03 }); const L = lockSet(F, H, 'hair'), top = F.chain('top', 'head', [H.h(0, 0.23, 0.02), H.h(0, 0.25, -0.12)], { kind: 'hair' });
      for (const [az, el, x, h, z, w] of [[8, 46, 0.010, 0.250, -0.075, 0.074], [28, 44, 0.044, 0.244, -0.075, 0.070], [-16, 46, -0.034, 0.248, -0.075, 0.072], [48, 40, 0.070, 0.220, -0.080, 0.066], [-40, 42, -0.066, 0.226, -0.080, 0.068], [68, 32, 0.086, 0.180, -0.082, 0.062], [-64, 34, -0.086, 0.186, -0.082, 0.062], [84, 20, 0.090, 0.130, -0.088, 0.056], [-84, 20, -0.090, 0.130, -0.088, 0.056]]) L.put(top, az, el, [x, h, z], w, { lift: 0.034, mid: 0.36, tip: 2.6, th: 0.34 });
      L.put(top, 6, 48, [0.052, 0.140, 0.108], 0.026, { lift: 0.05, th: 0.5 });   // swept back
      for (let i = 0; i < 7; i++) L.put(top, 105 + i * 25, 20 + (i % 2) * 22, [sin((105 + i * 25) * RAD) * 0.050, 0.130, -0.110 + cos((105 + i * 25) * RAD) * 0.01], 0.062, { lift: 0.016, tip: 2.6, th: 0.3 });
      const P = [H.h(0, 0.128, -0.108), [0, 1.640, -0.185], [0, 1.545, -0.215], [0, 1.44, -0.222], [0, 1.33, -0.215]], tail = F.chain('knot', 'head', P, { kind: 'tail' });
      F.raw('hair', join([[0, 0.060, 1.31], [0.022, 0.046, 1.37], [-0.022, 0.046, 1.35]].map(([x, w, e]) => lock({ a: P[0], b: [x * 1.6, 1.655, -0.275], c: [x * 1.8, e, -0.205], w, th: 0.6, center: [0, 1.5, -0.05], seg: 12, tip: 2.6, fat: 0.4 }))), chainSkin(F, 'head', tail, P));
      F.solid('leather', at(torus(0.016, 0.007), add(P[0], [0, 0, -0.010]), [1.3, 0, 0]), add(P[0], [-0.04, -0.04, -0.05]), add(P[0], [0.04, 0.04, 0.04]), 0.003, 260, F.rigid('head')); L.done();
      // short beard: a shell over the jaw with a jagged lower edge, plus a pointed tuft
      const jaw = grow(H.soft, 0.0045), m = H.h(0, 0.052, 0.1), n = H.h(0, 0, 0)[1];
      F.solid('beard', I(jaw, (a, b, c) => { const u = (b - n) / H.k, x = abs(a) / H.k; return (u - (0.036 + 0.52 * max(0, x - 0.026) + 0.004 * sin(x * 260))) * 0.7; }, (a, b, c) => -(c - J.head[2]) / 1 + 0.004), H.h(-0.1, -0.03, -0.02), H.h(0.1, 0.12, 0.12), 0.0032, 900, F.rigid('head'));
      const LB = []; for (const [x, w] of [[0, 0.036], [0.018, 0.028], [-0.018, 0.028]]) LB.push(lock({ a: H.h(x, 0.014, 0.066), b: H.h(x * 1.2, -0.012, 0.082), c: H.h(x * 0.5, -0.052 + abs(x), 0.076), w: w * H.k, center: H.h(0, 0.02, 0.0), th: 0.6 })); F.raw('beard', join(LB), hairSkin(F, []));
      F.raw('beard', join([1, -1].map(s => lock({ a: H.h(s * 0.004, 0.058, 0.099), b: H.h(s * 0.028, 0.062, 0.100), c: H.h(s * 0.052, 0.030, 0.082), w: 0.020 * H.k, center: H.h(0, 0.05, 0.0), th: 0.5 }))), hairSkin(F, []));
    },
  });
}

// ============================================================ BORIN, the dwarf
export function borin() {
  const B = { y: { hip: 0.585, spine: 0.690, chest: 0.810, shoulder: 1.035, neck: 1.080, head: 1.125, knee: 0.315, ankle: 0.085 }, shoulder: 0.212, hipW: 0.112, upper: 0.215, fore: 0.200, hand: 1.26, foot: 1.25, thick: 1.38, neckZ: 0.004, headZ: 0.022 };
  const F = new Figure('borin', B), { J } = F, y = B.y, A = anatomy(F, { w: 1.38, d: 1.42, waist: 0.136, waistD: 0.112, hips: 0.142, arm: [0.078, 0.064, 0.066, 0.046], leg: [0.108, 0.080, 0.078, 0.058] });
  const H = headShape(F, { scale: 1.17, jaw: 1.10, chin: 0.026, cheek: 1.04, chinY: 0.020, nose: 0.010, noseW: 2.1 }), k = H.k, body = F.body({ legs: true }), noLeg = F.body(), an = spin(B);
  F.mat('skin', '#f6c09c', '#c1766c', { kind: 'skin', rim: 0.5 }).mat('hair', '#d9662b', '#7e2a2a', { kind: 'hair', gloss: 0.9, glow: '#ffb469' })
    .mat('tunic', '#2b8a9c', '#174563').mat('steel', '#c3ccd8', '#66718e', { kind: 'metal', gloss: 1 }).mat('bronze', '#dc9a4a', '#87482f', { kind: 'metal', gloss: 0.8 }).mat('leather', '#7a4a2d', '#3f2232', { gloss: 0.2 })
    .mat('pants', '#5b4a4a', '#30263a').mat('boot', '#5a3a2a', '#2c1b28', { gloss: 0.2 }).mat('fur', '#e8dcc8', '#a08c98').mat('gem', '#4cc3f2', '#1f6da0', { gloss: 1, glow: '#0a2c40' });
  headPart(F, H, 0.066, { tris: 2400 });
  const lo = [-0.42, 0.44, -0.30], hi = [0.42, 1.24, 0.32];
  F.solid('tunic', S(0.03, I(grow(A.torso, 0.006), slab(0.56, 1.15)), mirror(I(cone(J.arm, J.elbow, 0.092, 0.084), (a, b, c) => along(J.elbow, J.dir)(a, b, c) + 0.02))), lo, hi, 0.0085, 1500, noLeg);
  // breastplate and rounded shoulder plates
  const plate = I(grow(A.torso, 0.026), slab(0.755, 1.045), (a, b, c) => { const n = [0, 1.105, 0.13]; return 0.115 - Math.hypot(a * 0.85, b - n[1], (c - n[2]) * 0.35); }, mirror((a, b, c) => 0.118 - len(sub([a, b, c], add(J.arm, [0.03, 0.0, 0])))));
  F.solid('steel', plate, lo, hi, 0.0072, 2000, noLeg);
  F.solid('bronze', I(grow(A.torso, 0.031), (a, b, c) => max(0.748 - b, b - 0.778)), lo, hi, 0.0060, 800, noLeg);
  F.solid('bronze', I(grow(A.torso, 0.0305), slab(0.77, 1.0), (a, b, c) => max(abs(a) - 0.011 - 0.02 * sst(0.95, 0.77, b), -c)), lo, hi, 0.0052, 500, noLeg);
  const sc = add(J.arm, [0.012, 0.018, 0.002]), onArm = p => { const s = p[0] > 0 ? 'L' : 'R'; return new Map([[F.byName['arm' + s], 0.55], [F.byName['clav' + s], 0.45]]); };
  const dome = (c, r, n, h) => I(cut(ell(c, [r, r * 0.88, r]), ell(add(c, [-0.012, -0.014, 0]), [r - 0.006, r * 0.86, r - 0.004])), (a, b, c2) => -(dot(sub([a, b, c2], c), n) - h)), nn = norm([0.52, 0.85, 0]);
  const b2 = [[-0.42, 0.86, -0.17], [0.42, 1.24, 0.18]];
  F.solid('steel', mirror(U(dome(add(sc, J.dir, 0.052), 0.118, nn, 0.018), dome(sc, 0.134, nn, 0.030))), ...b2, 0.0056, 2000, onArm);
  F.solid('bronze', mirror(I(grow(dome(sc, 0.134, nn, 0.030), 0.004), (a, b, c) => abs(dot(sub([a, b, c], sc), nn) - 0.036) - 0.008)), ...b2, 0.005, 900, onArm);
  F.solid('bronze', mirror(sphere(add(sc, [0.062, 0.104, 0]), 0.020)), ...b2, 0.005, 300, onArm);
  // belt with a big round buckle
  F.solid('leather', I(grow(A.torso, 0.030), slab(0.600, 0.668)), lo, hi, 0.0068, 700, noLeg);
  F.solid('bronze', at(cut(cyl(0.062, 0.014, 0.006), at(cyl(0.040, 0.02, 0.002), [0, 0.016, 0])), [0, 0.634, 0.192], [PI / 2, 0, 0]), [-0.08, 0.55, 0.15], [0.08, 0.71, 0.24], 0.0044, 500, F.rigid('spine'));
  F.solid('gem', at(ell([0, 0, 0], [0.026, 0.026, 0.014]), [0, 0.634, 0.198]), [-0.04, 0.59, 0.16], [0.04, 0.68, 0.23], 0.0036, 220, F.rigid('spine'));
  skirt(F, { y0: 0.618, y1: 0.285, r0: [0.216, 0.186], r1: [0.292, 0.262], angles: [14, 60, 110, 168, 192, 250, 300, 346], arcs: [[12, 169], [191, 348]], bones: 2, mat: 'tunic', trim: 'bronze', thick: 0.014, flute: 0.010 });
  trousers(F, 'pants', A, { k: 1.25, r0: 0.094, r1: 0.080, top: 0.285, end: 0.20, bulge: 0.080, tris: 1300 });
  boots(F, { boot: 'boot', sole: 'leather', cuff: 'fur', guard: 'steel' }, { k: 1.36, top: 0.250, r0: 0.068, r1: 0.054, cuffR: 0.082, cuffH: 0.030, fur: 1, tris: 1500 });
  gloves(F, 'leather', { fat: 1.05 });
  const gl = (g, t0, t1) => mirror(I(grow(A.arm, g), (a, b, c) => { const t = along(J.elbow, J.fdir)([a, b, c][0], b, c); return max(t0 - t, t - t1); }));
  F.solid('steel', gl(0.024, 0.030, 0.170), [-0.60, 0.62, -0.13], [0.60, 1.0, 0.14], 0.0062, 1200, noLeg); F.solid('bronze', gl(0.029, 0.026, 0.044), [-0.60, 0.62, -0.13], [0.60, 1.0, 0.14], 0.0056, 500, noLeg); F.solid('bronze', gl(0.029, 0.154, 0.172), [-0.60, 0.62, -0.13], [0.60, 1.0, 0.14], 0.0056, 500, noLeg);
  // hexagon plate over the heart
  const hp = [0.082, 0.935], hx = (a, b) => max(abs(b - hp[1]) - 0.062, abs(a - hp[0]) * 0.866 + abs(b - hp[1]) * 0.5 - 0.062), fr = (a, b, c) => -c + 0.02, hb = [[-0.02, 0.84, 0.05], [0.19, 1.03, 0.32]];
  F.solid('bronze', cut(I(grow(A.torso, 0.046), hx, fr), grow(A.torso, 0.012)), ...hb, 0.0042, 700, F.rigid('chest'), { group: 'plate' });
  F.solid('steel', cut(I(grow(A.torso, 0.052), (a, b) => hx(a, b) + 0.015, fr), grow(A.torso, 0.012)), ...hb, 0.0042, 600, F.rigid('chest'), { group: 'plate' });
  F.solid('gem', at(ell([0, 0, 0], [0.018, 0.018, 0.014]), [hp[0], hp[1], 0.232]), [0.04, 0.89, 0.18], [0.13, 0.98, 0.28], 0.0034, 180, F.rigid('chest'), { group: 'plate' });
  // mane, bronze band, eyebrows
  reseed(31); cap(F, H, 'hair', { lineY: 0.200, lean: 0.38, low: 0.03 }); const L = lockSet(F, H, 'hair'), top = F.chain('mane', 'head', [H.h(0, 0.23, 0), H.h(0, 0.27, -0.16)], { kind: 'hair' }), nape = F.chain('nape', 'head', [H.h(0, 0.08, -0.08), H.h(0, -0.04, -0.15)], { kind: 'hair' });
  for (const [el, n, up, back, l0, w] of [[66, 6, 0.050, 0.075, 1.0, 0.072], [44, 8, 0.014, 0.085, 1.0, 0.074], [20, 8, -0.040, 0.070, 1.0, 0.070]]) for (let i = 0; i < n; i++) { const az = 40 + (280 / (n - 1)) * i, s = scalp(H, az, el), q = sub(s.p, H.h(0, 0, 0)).map(v => v / k), l = l0 * (0.9 + rnd() * 0.35); L.put(el > 30 ? top : nape, az, el, [q[0] + s.n[0] * 0.046 * l, q[1] + up * l, q[2] + s.n[2] * 0.03 - back * l], w, { lift: 0.026, tip: 1.25, mid: 0.4 }); }
  for (const [az, x] of [[0, 0], [20, 0.034], [-20, -0.034], [40, 0.066], [-40, -0.066]]) L.put(top, az, 60, [x * 1.25, 0.285 - abs(x) * 0.5, -0.040], 0.070, { lift: 0.050, tip: 1.4 });
  for (let i = 0; i < 6; i++) L.put(nape, 118 + i * 25, -14, [sin((118 + i * 25) * RAD) * 0.105, -0.035, -0.100], 0.058, { lift: 0.020 });
  F.solid('bronze', at(bump(torus(0.100 * k, 0.0085 * k, 0.90, 1.02), (a, b, c) => 0), H.h(0, 0.182, -0.004), [0.14, 0, 0]), H.h(-0.12, 0.13, -0.14), H.h(0.12, 0.24, 0.13), 0.0042, 700, F.rigid('head'));
  const face = []; for (const s of [1, -1]) face.push(lock({ a: H.h(s * 0.012, 0.128, 0.094), b: H.h(s * 0.040, 0.146, 0.100), c: H.h(s * 0.078, 0.130, 0.066), w: 0.026 * k, center: H.h(0, 0.12, 0), th: 0.55, tip: 1.6 }));
  F.raw('hair', join(face), hairSkin(F, []));
  // the beard: a broad mass, two braids with rings, and a moustache
  const c0 = [H.h(0, 0.020, 0.070), [0, 1.055, 0.190], [0, 0.945, 0.232], [0, 0.830, 0.236], [0, 0.735, 0.226]], mid = F.chain('beard', 'head', c0, { kind: 'tail', stiff: 16, fall: 3 }), BL = [];
  for (const [x, e, w, z] of [[0, 0.735, 0.090, 0.012], [0.040, 0.775, 0.082, 0.006], [-0.040, 0.770, 0.082, 0.006], [0.080, 0.830, 0.074, -0.012], [-0.080, 0.825, 0.074, -0.012], [0.020, 0.800, 0.070, 0.022], [-0.022, 0.795, 0.070, 0.022]]) BL.push(lock({ a: H.h(x * 0.75, 0.030 + abs(x) * 0.45, 0.072 - abs(x) * 0.45), b: [x * 1.55, 0.985, 0.262 + z - abs(x) * 0.5], c: [x * 0.75, e, 0.222 + z - abs(x) * 0.25], w, th: 0.55, center: [0, 0.98, 0.02], seg: 12, tip: 2.0, fat: 0.6 }));
  F.raw('hair', join(BL), chainSkin(F, 'head', mid, c0));
  F.solid('hair', I(grow(H.soft, 0.010), (a, b, c) => { const u = (b - J.head[1]) / k, x = abs(a) / k; return (u - (0.036 + 0.75 * max(0, x - 0.030))) * 0.6; }, (a, b, c) => -(c - J.head[2]) + 0.0), H.h(-0.12, -0.04, -0.03), H.h(0.12, 0.15, 0.13), 0.0044, 900, F.rigid('head'));
  F.raw('hair', join([1, -1].flatMap(s => [lock({ a: H.h(s * 0.004, 0.052, 0.104), b: H.h(s * 0.040, 0.060, 0.118), c: H.h(s * 0.092, 0.006, 0.086), w: 0.036 * k, center: H.h(0, 0.05, 0), th: 0.6, seg: 9 }), lock({ a: H.h(s * 0.006, 0.050, 0.104), b: H.h(s * 0.034, 0.040, 0.118), c: H.h(s * 0.066, -0.020, 0.098), w: 0.030 * k, center: H.h(0, 0.05, 0), th: 0.6, seg: 9 })])), hairSkin(F, []));
  for (const s of [1, -1]) {
    const P = [H.h(s * 0.056, 0.030, 0.060), [s * 0.112, 1.060, 0.165], [s * 0.128, 0.965, 0.205], [s * 0.130, 0.870, 0.215]], ch = F.chain('braid' + (s > 0 ? 'L' : 'R'), 'head', P, { kind: 'tail', stiff: 15, fall: 4 }), sk = chainSkin(F, 'head', ch, P);
    const rope = U(cone(P[0], P[1], 0.026, 0.026), cone(P[1], P[2], 0.026, 0.022), cone(P[2], P[3], 0.022, 0.016)), bx = [[min(s * 0.03, s * 0.18), 0.83, 0.05], [max(s * 0.03, s * 0.18), 1.20, 0.27]];
    F.solid('hair', bump(rope, (a, b, c) => -0.0055 * abs(sin(b * 78 + (a * s) * 16))), ...bx, 0.0048, 900, sk);
    F.solid('bronze', at(cyl(0.0265, 0.013, 0.004), mix(P[2], P[3], 0.42)), ...bx, 0.0042, 300, sk); F.solid('hair', ell([P[3][0], P[3][1] - 0.022, P[3][2]], [0.019, 0.034, 0.017]), [bx[0][0], 0.80, 0.05], bx[1], 0.0048, 200, sk);
  }
  L.done();
  F.meta = { eye: H.h(0, 0.102, 0.10), faceBox: [-0.1 * k, J.head[1] - 0.012 * k, 0.2 * k, 0.2 * k], headCenter: H.h(0, 0.150, -0.008), headR: 0.1 * k, height: 1.46 };
  return F;
}

// ============================================================ GARROK, the orc with the greatsword
export function garrok() {
  const B = { y: { hip: 1.000, spine: 1.125, chest: 1.290, shoulder: 1.590, neck: 1.640, head: 1.700, knee: 0.525, ankle: 0.100 }, shoulder: 0.272, hipW: 0.118, upper: 0.330, fore: 0.300, hand: 1.48, foot: 1.30, thick: 1.55, neckZ: 0.020, headZ: 0.075 };
  const F = new Figure('garrok', B), { J } = F, y = B.y, A = anatomy(F, { w: 1.52, d: 1.46, waist: 0.112, waistD: 0.086, hips: 0.118, arm: [0.104, 0.074, 0.082, 0.054], leg: [0.122, 0.088, 0.086, 0.062] });
  const H = headShape(F, { scale: 1.14, jaw: 1.22, chin: 0.030, cheek: 1.08, chinY: 0.014, chinZ: 0.012, nose: 0.002, noseW: 2.5, ears: 'long' }), k = H.k, body = F.body({ legs: true, armR: 0.23 }), noLeg = F.body({ armR: 0.23 }), an = spin(B);
  F.mat('skin', '#86b560', '#3d6b58', { kind: 'skin', rim: 0.8 }).mat('hair', '#3a2f3d', '#191424', { kind: 'hair', gloss: 1, glow: '#c0708a' })
    .mat('iron', '#8f98a8', '#474c62', { kind: 'metal', gloss: 1 }).mat('bone', '#f3e8cf', '#a8939a').mat('sash', '#c22f35', '#6a1734').mat('leather', '#6e4429', '#371f2b', { gloss: 0.2 })
    .mat('pants', '#4a3f52', '#241f34').mat('fur', '#8a5f42', '#4a2d38').mat('boot', '#4d3527', '#271822', { gloss: 0.2 }).mat('gem', '#e8f04a', '#8c9a22', { gloss: 1, glow: '#2c3008' });
  headPart(F, H, 0.082, { tris: 2400 });
  const abs2 = [], T = A.torso; for (const [h, r] of [[1.205, 0.040], [1.135, 0.038], [1.068, 0.036]]) abs2.push(mirror(ell([0.036, h, 0.108], [0.036, 0.034, 0.030])));
  const flesh = S(0.030, T, mirror(S(0.04, A.arm, ell(add(J.arm, [0.020, 0.005, 0.0]), [0.108, 0.112, 0.108]), ell(add(mix(J.arm, J.elbow, 0.55), [0, 0, 0.030]), [0.070, 0.082, 0.066]), ell(add(mix(J.arm, J.elbow, 0.6), [0, 0, -0.032]), [0.066, 0.090, 0.062]))), ...abs2, mirror(ell([0.150, 1.330, -0.020], [0.060, 0.130, 0.085])), mirror(cone([0.030, 1.720, 0.010], [0.205, 1.600, -0.018], 0.062, 0.070)));
  F.solid('skin', I(flesh, slab(0.99, 1.78)), [-0.74, 0.95, -0.28], [0.74, 1.76, 0.30], 0.0092, 5200, noLeg);
  // straps, bone necklace, iron disc over the heart
  const strap = (nx, ny, c) => I(grow(flesh, 0.008), (a, b, z) => abs(a * nx + (b - 1.30) * ny - c) - 0.021, slab(1.05, 1.62), (a, b, z) => abs(a) - 0.245);
  F.solid('leather', strap(0.70, -0.71, 0.0), [-0.34, 1.0, -0.28], [0.34, 1.66, 0.30], 0.0080, 1100, noLeg);
  const nk = [0, 1.560, 0.040], beads = []; for (let i = 0; i < 15; i++) { const a = (i - 7) * 0.235, r = i % 2 ? 0.017 : 0.0145; beads.push(sphere([sin(a) * 0.150, 1.565 - cos(a) * 0.085, 0.030 + cos(a) * 0.150], r)); }
  F.solid('bone', U(...beads, cone([0, 1.462, 0.186], [0, 1.400, 0.200], 0.018, 0.004), mirror(cone([0.035, 1.466, 0.184], [0.044, 1.418, 0.196], 0.014, 0.003))), [-0.20, 1.36, -0.04], [0.20, 1.62, 0.24], 0.0050, 1300, noLeg);
  const hp = [0.098, 1.392], disc = r => (a, b) => Math.hypot(a - hp[0], b - hp[1]) - r, fr = (a, b, c) => -c + 0.03, hb = [[-0.02, 1.27, 0.06], [0.22, 1.51, 0.36]];
  F.solid('iron', cut(I(grow(flesh, 0.022), disc(0.088), fr), grow(flesh, 0.002)), ...hb, 0.0052, 800, F.rigid('chest'), { group: 'plate' });
  F.solid('leather', cut(I(grow(flesh, 0.027), (a, b) => abs(disc(0.080)(a, b)) - 0.008, fr), grow(flesh, 0.002)), ...hb, 0.0048, 700, F.rigid('chest'), { group: 'plate' });
  F.solid('iron', cone([hp[0], hp[1], 0.165], [hp[0] + 0.004, hp[1], 0.262], 0.030, 0.003), ...hb, 0.0046, 240, F.rigid('chest'), { group: 'plate' });
  // spiked iron shoulder and a fur collar
  const c0 = add(J.arm, [0.022, 0.022, 0]), nn = norm([0.50, 0.86, 0]), onArm = p => new Map([[F.byName.armL, 0.55], [F.byName.clavL, 0.45]]);
  const dome = (c, r, h) => I(cut(ell(c, [r, r * 0.86, r]), ell(add(c, [-0.014, -0.016, 0]), [r - 0.007, r * 0.84, r - 0.005])), (a, b, z) => -(dot(sub([a, b, z], c), nn) - h)), pb = [[0.12, 1.36, -0.22], [0.58, 1.95, 0.22]];
  F.solid('iron', U(dome(add(c0, J.dir, 0.075), 0.150, 0.018), dome(c0, 0.168, 0.034)), ...pb, 0.0068, 1500, onArm);
  const spike = (dx, dy, dz, l) => { const n = norm([dx, dy, dz]), a = add(c0, n, 0.130); return cone(a, add(a, n, l), 0.030, 0.003); };
  F.solid('bone', U(spike(0.45, 0.9, 0, 0.140), spike(0.85, 0.55, 0.12, 0.105), spike(0.10, 1.0, 0.30, 0.090), spike(0.10, 1.0, -0.30, 0.090)), ...pb, 0.0062, 700, onArm);
  reseed(17); const fur = []; for (let r = 0; r < 2; r++) for (let i = 0; i < 24; i++) {
    const a = (i + r * 0.5) / 24 * 2 * PI, sx = sin(a), cz = cos(a), bk = cz < 0 ? 1.15 : 0.95, L0 = (0.105 + rnd() * 0.045) * (r ? 0.8 : 1), p = [sx * 0.150, 1.640 - r * 0.012 - max(0, cz) * 0.070, 0.005 + cz * 0.130], q = [sx * (0.150 + L0 * 1.25 * bk) + (rnd() - 0.5) * 0.02, 1.640 - r * 0.045 - L0 * 0.62 - max(0, cz) * 0.085, 0.005 + cz * (0.130 + L0 * 0.80)];
    fur.push(lock({ a: p, b: add(mix(p, q, 0.5), [0, 0.050, 0]), c: q, w: 0.072 + rnd() * 0.02, th: 0.42, center: [0, 1.50, 0], seg: 5, tip: 1.3 }));
  }
  F.raw('fur', join(fur), p => { const m = F.torso(p), s = p[0] > 0 ? 'clavL' : 'clavR', w = sst(0.10, 0.26, abs(p[0])) * 0.6; for (const [b, v] of m) m.set(b, v * (1 - w)); m.set(F.byName[s], w); return m; });
  // waist: sash, belt, tabards front and back
  F.solid('sash', bump(I(grow(T, 0.020), slab(0.985, 1.085)), (a, b, c) => 0.004 * sin(b * 130 + Math.atan2(a, c) * 3)), [-0.32, 0.95, -0.26], [0.32, 1.12, 0.26], 0.0078, 900, noLeg);
  F.solid('leather', I(grow(T, 0.032), slab(1.012, 1.052)), [-0.32, 0.95, -0.26], [0.32, 1.12, 0.28], 0.0072, 700, noLeg);
  F.solid('iron', at(cut(cyl(0.058, 0.012, 0.005), at(cyl(0.034, 0.02, 0.002), [0, 0.014, 0])), [0, 1.032, 0.198], [PI / 2, 0, 0]), [-0.08, 0.95, 0.15], [0.08, 1.12, 0.24], 0.0046, 420, F.rigid('spine'));
  F.solid('gem', at(ell([0, 0, 0], [0.024, 0.024, 0.012]), [0, 1.032, 0.202]), [-0.04, 0.98, 0.17], [0.04, 1.08, 0.24], 0.0036, 200, F.rigid('spine'));
  skirt(F, { name: 'tabF', y0: 1.000, y1: 0.42, r0: [0.215, 0.180], r1: [0.300, 0.290], angles: [-30, 0, 30], arcs: [[-28, 28]], bones: 3, mat: 'sash', trim: 'leather', thick: 0.014 });
  skirt(F, { name: 'tabB', y0: 1.000, y1: 0.40, r0: [0.215, 0.180], r1: [0.300, 0.310], angles: [146, 180, 214], arcs: [[148, 212]], bones: 3, mat: 'sash', trim: 'leather', thick: 0.014 });
  skirt(F, { name: 'hide', y0: 1.000, y1: 0.66, r0: [0.222, 0.184], r1: [0.300, 0.250], angles: [40, 88, 136], arcs: [[42, 88], [90, 134]], bones: 2, mat: 'leather', thick: 0.016 });
  skirt(F, { name: 'hidf', y0: 1.000, y1: 0.66, r0: [0.222, 0.184], r1: [0.300, 0.250], angles: [224, 272, 320], arcs: [[226, 270], [272, 318]], bones: 2, mat: 'leather', thick: 0.016 });
  trousers(F, 'pants', A, { k: 1.38, r0: 0.098, r1: 0.084, top: 0.470, end: 0.36, bulge: 0.088, tris: 1700 });
  boots(F, { boot: 'boot', sole: 'leather', cuff: 'fur', guard: 'iron' }, { k: 1.42, top: 0.420, r0: 0.067, r1: 0.050, cuffR: 0.084, cuffH: 0.032, fur: 1, tris: 1700 });
  gloves(F, 'skin', { fat: 1.06, tris: 2400 });
  const gl = (g, t0, t1) => mirror(I(grow(A.arm, g), (a, b, c) => { const t = along(J.elbow, J.fdir)(a, b, c); return max(t0 - t, t - t1); })), gb = [[-0.78, 1.02, -0.15], [0.78, 1.50, 0.17]];
  F.solid('iron', gl(0.016, 0.075, 0.255), ...gb, 0.0072, 1200, noLeg); F.solid('leather', gl(0.022, 0.068, 0.092), ...gb, 0.0066, 500, noLeg); F.solid('leather', gl(0.022, 0.236, 0.260), ...gb, 0.0066, 500, noLeg);
  F.solid('fur', flip(I(grow(A.arm, 0.010), (a, b, c) => { const t = along(J.arm, J.dir)(a, b, c); return abs(t - 0.215) - 0.018; })), [-0.62, 1.26, -0.14], [-0.30, 1.56, 0.16], 0.0066, 420, noLeg);
  // tusks, heavy brow, topknot
  F.solid('bone', mirror(S(0.006, cone(H.h(0.0215, 0.034, 0.090), H.h(0.0265, 0.047, 0.1065), 0.0072 * k, 0.0062 * k), cone(H.h(0.0265, 0.047, 0.1065), H.h(0.0290, 0.074, 0.1085), 0.0062 * k, 0.0012 * k))), H.h(-0.06, 0.01, 0.05), H.h(0.06, 0.10, 0.13), 0.0026, 460, F.rigid('head'));
  F.solid('skin', mirror(S(0.01, cone(H.h(0.007, 0.121, 0.0870), H.h(0.040, 0.1285, 0.0800), 0.0120 * k, 0.0125 * k), cone(H.h(0.040, 0.1285, 0.0800), H.h(0.072, 0.128, 0.050), 0.0125 * k, 0.007 * k))), H.h(-0.10, 0.09, 0.02), H.h(0.10, 0.17, 0.12), 0.0036, 620, F.rigid('head'));
  F.solid('iron', at(torus(0.0135, 0.0036), H.h(0.128, 0.112, -0.030), [0, 0.2, 1.2]), H.h(0.09, 0.07, -0.07), H.h(0.17, 0.15, 0.02), 0.0028, 260, F.rigid('head'));
  const L = lockSet(F, H, 'hair'), Q = H.cran, line = plane(norm([0, -0.30, 0.95]), 0);
  F.solid('hair', (a, b, c) => { const u = [a / k, (b - J.head[1]) / k, (c - J.head[2]) / k]; return max(Q(a, b, c) - 0.010 * k, (0.052 - 0.10 * sst(0.10, -0.08, u[2])) * 0 + abs(u[0]) * k - 0.050 * k - 0.02 * k * sst(0.02, -0.09, u[2]), (0.120 - u[1]) * k * (u[2] > -0.02 ? 1 : 0.0) + (u[2] > -0.02 ? 0 : (0.03 - u[1]) * k), u[2] * k - 0.078 * k); }, H.h(-0.12, 0, -0.13), H.h(0.12, 0.28, 0.10), 0.0050, 900, F.rigid('head'));
  const Pt = [H.h(0, 0.240, -0.055), [0, 2.045, -0.040], [0, 1.985, -0.175], [0, 1.840, -0.255], [0, 1.660, -0.285], [0, 1.480, -0.285]], tail = F.chain('knot', 'head', Pt, { kind: 'tail', stiff: 13 }), locks = [];
  for (const [x, w, e, z] of [[0, 0.120, 1.46, 0], [0.045, 0.100, 1.54, 0.01], [-0.045, 0.100, 1.52, 0.01], [0.080, 0.080, 1.66, 0.03], [-0.080, 0.080, 1.64, 0.03], [0.025, 0.090, 1.58, -0.045], [-0.025, 0.090, 1.60, -0.045]]) locks.push(lock({ a: add(Pt[0], [x * 0.3, 0, 0]), b: [x * 1.25, 2.250 - abs(x) * 1.1, -0.330 + z], c: [x * 1.7, e, -0.265 + z], w, th: 0.62, center: [0, 1.75, -0.02], seg: 14, tip: 1.9, fat: 0.34 }));
  F.raw('hair', join(locks), chainSkin(F, 'head', tail, Pt));
  F.solid('bone', at(cyl(0.040, 0.020, 0.006), add(Pt[0], [0, 0.026, -0.004]), [-0.15, 0, 0]), add(Pt[0], [-0.07, -0.03, -0.07]), add(Pt[0], [0.07, 0.08, 0.07]), 0.0044, 400, F.rigid('head'));
  L.done();
  F.meta = { eye: H.h(0, 0.102, 0.10), faceBox: [-0.1 * k, J.head[1] - 0.012 * k, 0.2 * k, 0.2 * k], headCenter: H.h(0, 0.150, -0.008), headR: 0.1 * k, height: 2.02 };
  return F;
}

// ============================================================ THE HERALD, champion of the demon lord
export function herald() {
  const B = { y: { hip: 1.035, spine: 1.145, chest: 1.285, shoulder: 1.525, neck: 1.578, head: 1.660, knee: 0.548, ankle: 0.096 }, shoulder: 0.192, hipW: 0.094, upper: 0.286, fore: 0.262, hand: 1.12, foot: 1.10, thick: 1.06 };
  const F = new Figure('herald', B), { J } = F, y = B.y, A = anatomy(F, { w: 1.06, d: 1.06, waist: 0.110, arm: [0.060, 0.047, 0.047, 0.033], leg: [0.088, 0.060, 0.058, 0.040] });
  const H = headShape(F, { scale: 1.08, jaw: 0.95, chin: 0.018 }), k = H.k, body = F.body({ legs: true }), noLeg = F.body(), an = spin(B);
  F.mat('skin', '#2a2036', '#120c1c', { kind: 'skin', rim: 0.8 }).mat('hair', '#f2edf6', '#9a86b8', { kind: 'hair', gloss: 1, glow: '#ffffff' })
    .mat('plate', '#544a68', '#241a36', { kind: 'metal', gloss: 1, rim: 1 }).mat('dark', '#2b2338', '#130c1e', { rim: 1 }).mat('red', '#b3202f', '#54102a').mat('gilt', '#c98a4a', '#6a2f30', { kind: 'metal', gloss: 0.9 })
    .mat('cape', '#3a1426', '#1a0a1c', { rim: 1 }).mat('ember', '#ff6a3c', '#ff3a2a', { glow: '#b02418', rim: 0 }).mat('horn', '#d8c8c4', '#6c4a60', { gloss: 0.6 });
  const lo = [-0.34, 0.92, -0.22], hi = [0.34, 1.70, 0.24];
  F.solid('dark', S(0.02, I(grow(A.torso, 0.003), slab(0.94, 1.60)), I(cone([0, y.neck - 0.05, -0.022], [0, y.head + 0.05, -0.006], 0.062, 0.056), slab(1.50, 1.74))), lo, [0.34, 1.78, 0.24], 0.0076, 1100, noLeg);
  F.solid('dark', mirror(grow(A.arm, 0.004)), [-0.66, 0.98, -0.1], [0.66, 1.62, 0.12], 0.0074, 900, noLeg);
  // helm: closed, with a slanted burning visor and two horns
  const helm0 = S(0.030 * k, grow(H.soft, 0.013 * k), cone(H.h(0, 0.06, 0.05), H.h(0, 0.000, 0.088), 0.050 * k, 0.010 * k), cone(H.h(0, 0.250, -0.01), H.h(0, 0.262, -0.09), 0.012 * k, 0.008 * k));
  const slit = mirror((a, b, c) => { const u = a / k, v = (b - J.head[1]) / k, w = (c - J.head[2]) / k; return max(abs(v - 0.108 - (u - 0.03) * 0.42) - 0.0095 * (1 - u * 5), 0.008 - u, u - 0.070, -w) * k; });
  const head = [H.h(-0.14, -0.03, -0.14), H.h(0.14, 0.30, 0.16)], hd = F.rigid('head');
  F.solid('plate', cut(helm0, (a, b, c) => max(slit(a, b, c), -(H.soft(a, b, c) - 0.002)), 0.004), ...head, 0.0040, 2600, hd);
  F.solid('ember', I(grow(H.soft, 0.0075 * k), (a, b, c) => slit(a, b, c) - 0.004), ...head, 0.0032, 500, hd);
  F.solid('gilt', I(grow(helm0, 0.0035), (a, b, c) => max(abs(a) - 0.0065, -(c - J.head[2]) - 0.05, (J.head[1] + 0.125 * k - b))), ...head, 0.0036, 500, hd);
  F.solid('gilt', mirror(I(grow(helm0, 0.0035), (a, b, c) => abs(slit(a, b, c) - 0.010) - 0.0030, (a, b, c) => -(c - J.head[2]) + 0.01)), ...head, 0.0034, 900, hd);
  const horn = []; let pr = null; for (let i = 0; i <= 9; i++) { const t = i / 9, a = t * 2.3, p = H.h(0.078 + 0.085 * sin(a * 0.72), 0.185 + 0.150 * t + 0.030 * sin(a), -0.010 - 0.150 * t * t + 0.02 * t), r = (0.0235 * Math.pow(1 - t, 0.75) + 0.0018) * k; if (pr) horn.push(cone(pr.p, p, pr.r, r)); pr = { p, r }; }
  F.solid('horn', mirror(bump(U(...horn), (a, b, c) => -0.0016 * max(0, sin(b * 260)))), H.h(-0.22, 0.13, -0.22), H.h(0.22, 0.42, 0.05), 0.0044, 1500, hd);
  // breastplate with burning cracks
  const pl0 = S(0.03, grow(A.torso, 0.020), mirror(ell([0.066, y.chest + 0.135, 0.072], [0.074, 0.060, 0.048]))), armHole = mirror((a, b, c) => 0.104 - len(sub([a, b, c], add(J.arm, [0.02, 0, 0]))));
  const plate = I(pl0, slab(1.190, 1.545), (a, b, c) => 0.088 - Math.hypot(a, b - 1.60, (c - 0.05) * 0.5), armHole);
  F.solid('plate', plate, lo, hi, 0.0066, 2200, noLeg);
  F.solid('gilt', I(grow(pl0, 0.004), (a, b, c) => abs(0.088 + 0.008 - Math.hypot(a, b - 1.60, (c - 0.05) * 0.5)) - 0.0075, armHole), lo, hi, 0.0050, 700, noLeg);
  F.solid('ember', I(grow(pl0, 0.0032), slab(1.20, 1.47), mirror((a, b, c) => min(abs(b - 1.215 - a * 1.75) * 0.5, abs(b - 1.330 + a * 0.55) + 0.8 * max(0, a - 0.10)) - 0.0040), (a, b, c) => -c), [-0.22, 1.18, 0.0], [0.22, 1.50, 0.24], 0.0040, 900, noLeg);
  for (const [h, g] of [[1.165, 0.017], [1.120, 0.016], [1.075, 0.018]]) F.solid('plate', I(grow(A.torso, g), (a, b, c) => abs(b - h - 0.012 * cos(Math.atan2(a, c) * 2)) - 0.021), lo, hi, 0.0064, 600, noLeg);
  F.solid('gilt', I(grow(A.torso, 0.027), slab(1.020, 1.050)), lo, hi, 0.0060, 600, noLeg);
  F.solid('ember', at(ell([0, 0, 0], [0.020, 0.024, 0.012]), [0, 1.036, 0.132]), [-0.04, 0.99, 0.09], [0.04, 1.08, 0.17], 0.0034, 180, F.rigid('spine'));
  // heart plate: a horned mask
  const hp = [0.064, 1.405], m2 = (a, b) => { const u = (a - hp[0]) / 0.058, v = (b - hp[1]) / 0.070; return (max(abs(u) + 0.55 * max(0, -v), abs(v) * 0.92 + 0.25 * abs(u)) - 0.95) * 0.055; }, fr = (a, b, c) => -c + 0.02, hb = [[-0.03, 1.30, 0.03], [0.16, 1.52, 0.27]];
  F.solid('gilt', cut(I(grow(pl0, 0.013), m2, fr), grow(pl0, 0.001)), ...hb, 0.0040, 700, F.rigid('chest'), { group: 'plate' });
  F.solid('plate', cut(I(grow(pl0, 0.019), (a, b) => m2(a, b) + 0.011, fr), grow(pl0, 0.001)), ...hb, 0.0040, 600, F.rigid('chest'), { group: 'plate' });
  F.solid('ember', at(ell([0, 0, 0], [0.013, 0.020, 0.012]), [hp[0], hp[1], 0.188]), [0.03, 1.36, 0.14], [0.10, 1.45, 0.24], 0.0032, 160, F.rigid('chest'), { group: 'plate' });
  // shoulders: stacked blades
  const c0 = add(J.arm, [0.014, 0.016, 0]), nn = norm([0.58, 0.81, 0]), onArm = p => { const s = p[0] > 0 ? 'L' : 'R'; return new Map([[F.byName['arm' + s], 0.58], [F.byName['clav' + s], 0.42]]); };
  const dome = (c, r, h) => I(cut(ell(c, [r, r * 0.86, r * 1.05]), ell(add(c, [-0.011, -0.013, 0]), [r - 0.005, r * 0.84, r * 1.05 - 0.003])), (a, b, z) => -(dot(sub([a, b, z], c), nn) - h - abs(z) * 0.18)), pb = [[-0.50, 1.28, -0.16], [0.50, 1.80, 0.16]];
  F.solid('plate', mirror(U(dome(add(c0, J.dir, 0.095), 0.094, 0.008), dome(add(c0, J.dir, 0.050), 0.106, 0.014), dome(c0, 0.118, 0.022))), ...pb, 0.0052, 2400, onArm);
  F.solid('gilt', mirror(I(grow(dome(c0, 0.118, 0.022), 0.0035), (a, b, z) => abs(dot(sub([a, b, z], c0), nn) - 0.028 - abs(z) * 0.18) - 0.007)), ...pb, 0.0046, 900, onArm);
  F.solid('horn', mirror(U(cone(add(c0, [0.045, 0.082, 0]), add(c0, [0.115, 0.205, -0.02]), 0.020, 0.002), cone(add(c0, [0.082, 0.050, 0.03]), add(c0, [0.170, 0.110, 0.03]), 0.016, 0.002))), ...pb, 0.0050, 600, onArm);
  // arms
  const gl = (g, t0, t1) => mirror(I(grow(A.arm, g), (a, b, c) => { const t = along(J.elbow, J.fdir)(a, b, c); return max(t0 - t, t - t1); })), gb = [[-0.68, 0.98, -0.12], [0.68, 1.42, 0.13]];
  F.solid('plate', gl(0.018, 0.028, 0.222), ...gb, 0.0060, 1200, noLeg); F.solid('gilt', gl(0.0225, 0.206, 0.224), ...gb, 0.0052, 500, noLeg); F.solid('plate', mirror(S(0.01, ell(add(J.elbow, [0.006, 0, -0.012]), [0.060, 0.060, 0.062]), cone(add(J.elbow, [0.02, 0, -0.045]), add(J.elbow, [0.06, 0.02, -0.120]), 0.022, 0.002))), ...gb, 0.0060, 700, F.sided('fore'));
  gloves(F, 'plate', { tris: 2300 });
  // legs
  F.solid('dark', mirror(I(S(0.03, grow(A.leg, 0.004), I(grow(A.torso, 0.004), slab(0.88, 1.08))), slab(0.42, 1.06))), [-0.24, 0.40, -0.18], [0.24, 1.08, 0.18], 0.0082, 1100, body);
  F.solid('plate', mirror(I(grow(A.leg, 0.018), slab(0.60, 0.86), (a, b, c) => -c - 0.03 + 0.2 * abs(a - J.thigh[0]))), [-0.24, 0.56, -0.05], [0.24, 0.90, 0.16], 0.0062, 1000, body);
  boots(F, { boot: 'plate', sole: 'dark', guard: 'gilt' }, { k: 1.10, top: 0.500, r0: 0.066, r1: 0.047, tris: 1800 });
  F.solid('plate', mirror(S(0.012, ell(add(J.knee, [0, 0.004, 0.034]), [0.056, 0.066, 0.046]), cone(add(J.knee, [0, 0.02, 0.06]), add(J.knee, [0, 0.085, 0.105]), 0.022, 0.003))), [-0.2, 0.44, 0], [0.2, 0.68, 0.17], 0.0056, 800, F.sided('shin'));
  skirt(F, { name: 'tabF', y0: 1.030, y1: 0.44, r0: [0.168, 0.136], r1: [0.240, 0.240], angles: [-34, 0, 34], arcs: [[-31, 31]], bones: 3, mat: 'red', trim: 'gilt' });
  skirt(F, { name: 'tas', y0: 1.030, y1: 0.76, r0: [0.170, 0.136], r1: [0.245, 0.215], angles: [38, 82, 126], arcs: [[40, 82], [84, 126]], bones: 1, mat: 'plate', thick: 0.014 });
  skirt(F, { name: 'tat', y0: 1.030, y1: 0.76, r0: [0.170, 0.136], r1: [0.245, 0.215], angles: [234, 278, 322], arcs: [[234, 276], [278, 320]], bones: 1, mat: 'plate', thick: 0.014 });
  // cape: five springy columns, torn along the hem
  const cols = [-1, -0.5, 0, 0.5, 1], cp = (u, v) => [u * (0.205 + 0.190 * v), 1.530 - 1.300 * v, -0.125 - 0.045 * cos(u * 1.4) - 0.115 * v + 0.016 * v * sin(u * 9)], ids = cols.map((u, i) => F.chain('cape' + i + '_', 'chest', [0, 0.27, 0.52, 0.77, 1].map(v => cp(u, v)), { kind: 'ribbon', stiff: 7, fall: 4.4, wind: 1.8 }));
  const capeSkin = (p, uv) => { const g = (uv[0] + 1) * 2, i = clamp(Math.floor(g), 0, 3), f = g - i, t = clamp(uv[1] / 1.02, 0, 0.999) * 4, b = Math.floor(t), h = sst(0, 0.6, t - b), out = new Map(), put = (q, w) => out.set(q, (out.get(q) || 0) + w); for (const [c, w] of [[i, 1 - f], [i + 1, f]]) { put(b ? ids[c][b - 1] : F.byName.chest, w * (1 - h)); put(ids[c][b], w * h); } return out; };
  const torn = u => 1 - 0.16 * Math.pow(abs(((u * 4.5 + 9.2) % 1) * 2 - 1), 1.0) - 0.05 * sin(u * 23);
  F.raw('cape', sheet((u, v) => cp(u, v * torn(u)), 36, 14, 0.010, { u: [-1, 1] }), capeSkin);
  F.raw('red', sheet((u, v) => { const q = cp(u, v * torn(u)); return [q[0] * 0.985, q[1], q[2] + 0.011]; }, 36, 14, 0.008, { u: [-0.98, 0.98], v: [0, 0.985] }), capeSkin);
  F.solid('gilt', mirror(S(0.01, ell([0.120, 1.545, -0.075], [0.034, 0.030, 0.026]), ell([0.120, 1.530, 0.075], [0.026, 0.026, 0.020]))), [-0.2, 1.47, -0.14], [0.2, 1.60, 0.14], 0.0050, 500, noLeg);
  // white hair falling out of the helm
  const Pt = [H.h(0, 0.085, -0.095), [0, 1.665, -0.180], [0, 1.545, -0.225], [0, 1.400, -0.245], [0, 1.240, -0.250], [0, 1.080, -0.250]], tail = F.chain('mane', 'head', Pt, { kind: 'tail' }), locks = [];
  for (const [x, w, e] of [[0, 0.090, 1.06], [0.040, 0.080, 1.14], [-0.040, 0.080, 1.12], [0.072, 0.066, 1.26], [-0.072, 0.066, 1.24], [0.020, 0.070, 1.00], [-0.022, 0.070, 1.02]]) locks.push(lock({ a: H.h(x * 0.9, 0.075, -0.080), b: [x * 1.7, 1.610, -0.315], c: [x * 1.8, e, -0.245], w, th: 0.5, center: [0, 1.4, -0.04], seg: 14, tip: 2.4, fat: 0.5 }));
  F.raw('hair', join(locks), chainSkin(F, 'head', tail, Pt));
  F.meta = { eye: H.h(0, 0.108, 0.10), faceBox: [-0.1 * k, J.head[1] - 0.012 * k, 0.2 * k, 0.2 * k], headCenter: H.h(0, 0.150, -0.008), headR: 0.1 * k, height: 1.95 };
  return F;
}
export { slab, spin, headPart, cap, hairSkin, skirt, ribbon, ring, along, gloves, trousers, boots, lockSet, chainSkin };
