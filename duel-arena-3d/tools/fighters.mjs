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
  const { J, B } = F, neck = cone([0, B.y.neck - 0.05, -0.022], [0, J.head[1] + 0.045 * H.k, -0.006], neckR * 1.12, neckR);
  const skin = F.body({ arms: false });
  F.solid('skin', H.face, [-0.13 * H.k, J.head[1] - 0.03, -0.13 * H.k], [0.13 * H.k, J.head[1] + 0.27 * H.k, 0.15 * H.k], 0.0034 * H.k, o.tris || 2600, F.rigid('head'), { face: true, normalFrom: H.soft, normalEps: 0.012 * H.k });
  F.solid('skin', H.ears, [-0.24 * H.k, J.head[1] + 0.02, -0.12 * H.k], [0.24 * H.k, J.head[1] + 0.24 * H.k, 0.06 * H.k], 0.003 * H.k, 700, F.rigid('head'));
  F.solid('skin', neck, [-0.13 * H.k, B.y.neck - 0.13, -0.15], [0.13 * H.k, J.head[1] + 0.06, 0.12], 0.006, 500, skin);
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

// ============================================================ REN, the human swordsman
export function ren(o = {}) {
  const B = { y: { hip: 0.955, spine: 1.055, chest: 1.185, shoulder: 1.405, neck: 1.452, head: 1.530, knee: 0.505, ankle: 0.088 }, shoulder: 0.172, hipW: 0.088, upper: 0.262, fore: 0.238, hand: 1, foot: 1 };
  const F = new Figure('ren', B), { J } = F, y = B.y, A = anatomy(F, {}), H = headShape(F, { scale: 1.10, jaw: 0.93, chin: 0.016 }), an = spin(B);
  F.mat('skin', '#ffdcc2', '#d99a92', { kind: 'skin', rim: 0.5 }).mat('hair', '#2c3350', '#151830', { kind: 'hair', gloss: 1 })
    .mat('shirt', '#3a3d4c', '#22222f').mat('coat', '#2f4a8c', '#1b2657').mat('trim', '#f0c668', '#a9713a', { gloss: 0.6 })
    .mat('scarf', '#e0353c', '#8a1836').mat('pants', '#efe6d4', '#a898ab').mat('leather', '#7b4a2c', '#43223a', { gloss: 0.25 })
    .mat('boot', '#4a3038', '#271828', { gloss: 0.3 }).mat('steel', '#c8d2e2', '#6d7896', { kind: 'metal', gloss: 1 }).mat('gem', '#ff6a4d', '#b02a2a', { gloss: 1, glow: '#40100a' });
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
  F.solid('steel', U(lame(0.085, 0.092, 0.012), lame(0.040, 0.099, 0.018)), ...box1, 0.0046, 1000, onArm);
  F.solid('steel', lame(-0.006, 0.108, 0.026), ...box1, 0.0046, 700, onArm);
  F.solid('trim', I(grow(lame(-0.006, 0.108, 0.026), 0.0035), (x, yy, z) => { const c = add(add(J.arm, J.dir, -0.006), [0.006, 0.010, 0]); return abs(dot(sub([x, yy, z], c), norm([0.62, 0.78, 0])) - 0.031) - 0.0065; }), ...box1, 0.004, 700, onArm);
  // hands and forearms
  const hands = mirror(fist(J, 1.03));
  F.solid('leather', hands, [-0.66, 0.86, -0.08], [0.66, 1.12, 0.08], 0.0036, 3000, noLeg, { normalEps: 0.0016 });
  F.solid('leather', mirror(cone(add(J.wrist, J.fdir, -0.055), add(J.wrist, J.fdir, 0.004), 0.043, 0.032)), [-0.6, 0.94, -0.08], [0.6, 1.16, 0.08], 0.0055, 500, noLeg);
  F.solid('steel', flip(I(grow(A.arm, 0.017), (x, yy, z) => { const t = dot(sub([x, yy, z], J.elbow), J.fdir); return max(0.045 - t, t - 0.185); }, (x, yy, z) => 0.2 * abs(x - 0.45) - (z + 0.03))), [-0.58, 0.98, -0.08], [-0.36, 1.24, 0.09], 0.0048, 600, noLeg);
  // legs
  const pants = mirror(S(0.045, I(grow(A.torso, 0.009), slab(0.80, 1.02)), cone([0.080, 0.92, -0.004], [0.104, 0.56, 0.010], 0.098, 0.082), ell([0.103, 0.455, 0.004], [0.082, 0.085, 0.084])));
  F.solid('pants', I(bump(pants, (x, yy, z) => 0.0035 * sin(yy * 95 + abs(x) * 30 + z * 22) * sst(0.62, 0.48, yy)), slab(0.385, 1.0)), [-0.24, 0.34, -0.18], [0.24, 1.03, 0.18], 0.0085, 2000, body);
  const boot = S(0.022, cone([0.104, 0.40, 0.002], [0.104, 0.10, -0.012], 0.066, 0.047), cone([0.104, 0.058, -0.022], [0.110, 0.040, 0.098], 0.047, 0.037), ell([0.104, 0.30, -0.012], [0.062, 0.10, 0.066]));
  const legs1 = [[-0.21, -0.01, -0.13], [0.21, 0.46, 0.17]];
  F.solid('boot', mirror(I(boot, slab(0.018, 0.40))), ...legs1, 0.0066, 1900, body);
  F.solid('leather', mirror(I(grow(boot, 0.0065), slab(0.0, 0.0225))), ...legs1, 0.0055, 600, body);
  F.solid('leather', mirror(at(cyl(0.078, 0.021, 0.009), [0.104, 0.402, 0.001], [0.08, 0, 0])), ...legs1, 0.006, 600, body);
  F.solid('steel', mirror(cut(I(grow(boot, 0.014), slab(0.135, 0.385), (x, yy, z) => abs(x - 0.104) - 0.030 - 0.09 * (yy - 0.13), (x, yy, z) => 0.0 - z), grow(boot, 0.004))), ...legs1, 0.005, 900, body);
  // scarf
  const fold = f => bump(f, (x, yy, z) => 0.0035 * sin(Math.atan2(x, z) * 8 + yy * 120));
  F.solid('scarf', fold(S(0.014, at(torus(0.079, 0.031, 1, 1.02), [0, 1.462, -0.006], [0.20, 0, 0.06]), at(torus(0.090, 0.030, 1.05, 1.02), [0, 1.428, 0.0], [0.26, 0, -0.10]), ell([0.012, 1.404, 0.088], [0.052, 0.036, 0.030]))), [-0.17, 1.34, -0.16], [0.17, 1.54, 0.17], 0.0058, 1500, p => F.torso(p));
  ribbon(F, 'scarfA', 'chest', 'scarf', [[0.050, 1.440, -0.108], [0.070, 1.34, -0.150], [0.080, 1.22, -0.162], [0.086, 1.09, -0.168], [0.090, 0.96, -0.172], [0.094, 0.83, -0.176]], 0.098, { trim: 'trim', across: [0.94, 0, -0.34] });
  ribbon(F, 'scarfB', 'chest', 'scarf', [[-0.012, 1.445, -0.112], [-0.020, 1.34, -0.156], [-0.026, 1.23, -0.170], [-0.030, 1.12, -0.176], [-0.034, 1.01, -0.180]], 0.090, { trim: 'trim', across: [0.96, 0, 0.28] });
  // coat tails
  const angs = [24, 62, 102, 142, 172];
  skirt(F, { y0: 1.018, y1: 0.47, r0: [0.163, 0.128], r1: [0.268, 0.240], angles: [...angs, ...angs.map(a => 360 - a).reverse()], arcs: [[22, 173], [187, 338]], mat: 'coat', trim: 'trim', hem: az => 1 + 0.10 * cos(az * RAD) * -1 });
  // hair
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
