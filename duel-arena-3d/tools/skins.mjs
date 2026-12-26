// The skins Scott approved as paintings, sculpted as fighters. One function per painting, built from a shared wardrobe.
// Every skin has the same human skeleton sizes for its body type, so a skin changes the look and never the rules.
import { add, mix, sub, norm, dot, len, U, S, I, cone, ell, sphere, box, cyl, torus, cut, at, grow, mirror, flip, bump } from './sdf.mjs';
import { Figure, lock, join, sheet, sst, clamp, RAD, rnd, reseed } from './figure.mjs';
import { anatomy, headShape, scalp, slab, headPart, cap, hairSkin, skirt, ribbon, along, gloves, trousers, boots, lockSet, chainSkin } from './fighters.mjs';
const { sin, cos, abs, max, min, PI } = Math;

const TYPES = {
  man: { B: { y: { hip: 0.955, spine: 1.055, chest: 1.185, shoulder: 1.405, neck: 1.452, head: 1.530, knee: 0.505, ankle: 0.088 }, shoulder: 0.172, hipW: 0.088, upper: 0.262, fore: 0.238, hand: 1, foot: 1 }, body: {}, head: { scale: 1.06, jaw: 0.84, chin: 0.0130, cheek: 0.92, chinY: 0.006 }, neck: 0.043, height: 1.80 },
  woman: { B: { y: { hip: 0.955, spine: 1.045, chest: 1.165, shoulder: 1.365, neck: 1.412, head: 1.490, knee: 0.505, ankle: 0.085 }, shoulder: 0.140, hipW: 0.080, upper: 0.250, fore: 0.228, hand: 0.88, foot: 0.90, thick: 0.86 }, body: { w: 0.86, d: 0.92, bust: 1, waist: 0.098, waistD: 0.084, hips: 0.155, arm: [0.041, 0.033, 0.033, 0.023], leg: [0.078, 0.048, 0.048, 0.030] }, head: { scale: 1.06, jaw: 0.75, chin: 0.0105, cheek: 0.92, chinY: 0.014 }, neck: 0.035, height: 1.76 },
  giant: { B: { y: { hip: 0.980, spine: 1.085, chest: 1.225, shoulder: 1.475, neck: 1.528, head: 1.605, knee: 0.515, ankle: 0.092 }, shoulder: 0.215, hipW: 0.102, upper: 0.280, fore: 0.252, hand: 1.14, foot: 1.12, thick: 1.28 }, body: { w: 1.26, d: 1.24, waist: 0.122, waistD: 0.098, hips: 0.136, arm: [0.076, 0.060, 0.061, 0.041], leg: [0.102, 0.070, 0.068, 0.046] }, head: { scale: 1.08, jaw: 1.06, chin: 0.021, cheek: 0.98, nose: 0.004, noseW: 1.3 }, neck: 0.060, height: 1.88 },
};

class Tailor {
  constructor(name, type, colours, o = {}) {
    const T = TYPES[type], F = this.F = new Figure(name, T.B); this.T = T; this.type = type; this.J = F.J; this.B = T.B; this.y = T.B.y; this.w = T.body.w || 1; this.d = T.body.d || 1;
    this.A = anatomy(F, T.body); this.H = headShape(F, { ...T.head, ...o.head }); this.legs = F.body({ legs: true }); this.arms = F.body();
    for (const [n, c, s, x] of colours) F.mat(n, c, s, x);
    const R = 0.36 * max(1, this.w); this.lo = [-R, this.y.hip - 0.12, -0.24 * max(1, this.d)]; this.hi = [R, this.y.neck + 0.13, 0.24 * max(1, this.d)];
    const L = this.L = this.J.grip[0] + 0.13; this.alo = [-L, this.J.grip[1] - 0.12, -0.16]; this.ahi = [L, this.y.shoulder + 0.14, 0.16];
    headPart(F, this.H, T.neck);
    this.neckC = cone([0, this.y.neck - 0.05, -0.020], [0, this.y.head + 0.02, -0.007], T.neck * 1.32, T.neck * 1.18);
  }
  put(mat, f, h = 0.0066, tris = 900, o = {}) { this.F.solid(mat, f, o.lo || this.lo, o.hi || this.hi, h, tris, o.skin || this.arms, o.x); return this; }
  // cloth on the trunk between two heights
  trunk(mat, g, y0, y1, o = {}) { return this.put(mat, o.with ? o.with(I(grow(this.A.torso, g), slab(y0, y1))) : I(grow(this.A.torso, g), slab(y0, y1)), o.h || 0.0068, o.tris || 1100, { skin: o.skin }); }
  collar(mat, up = 0.045, g = 0.004, tris = 420) { return this.put(mat, I(grow(this.neckC, g), slab(this.y.neck - 0.045, this.y.neck + up)), 0.0056, tris, { skin: p => this.F.torso(p) }); }
  arm(mat, shape, h = 0.0066, tris = 1300) { return this.put(mat, shape, h, tris, { lo: this.alo, hi: this.ahi }); }
  // a sleeve along the arm: radii at shoulder, elbow and cuff, from 0 (shoulder) to end (0..1 upper arm, 1..2 forearm)
  sleeve(r0, r1, r2, end = 2, o = {}) {
    const { J } = this, stop = end <= 1 ? add(J.arm, J.dir, this.B.upper * end) : add(J.elbow, J.fdir, this.B.fore * (end - 1)), dir = end <= 1 ? J.dir : J.fdir;
    const body = end <= 1 ? cone(J.arm, stop, r0, r2) : S(0.03, cone(J.arm, J.elbow, r0, r1), cone(J.elbow, stop, r1, r2));
    const wr = o.wrinkle === false ? body : bump(body, (a, b, c) => 0.0032 * sin((abs(a) - b) * 62 + c * 30));
    return mirror(I(cut(wr, o.open ? cone(add(stop, dir, -0.06), add(stop, dir, 0.05), 0.01, r2 * 1.02) : () => 9), (a, b, c) => along(stop, dir)(a, b, c), o.from ? (a, b, c) => o.from - along(J.arm, J.dir)(a, b, c) : () => -9));
  }
  band(shape, t, half, where = 'fore', g = 0.004) { const { J } = this, a = where === 'fore' ? J.elbow : J.arm, d = where === 'fore' ? J.fdir : J.dir; return I(grow(shape, g), mirror((x, y, z) => abs(along(a, d)(x, y, z) - t) - half)); }
  belt(mat, yy, half, g = 0.028, buckle) {
    this.trunk(mat, g, yy - half, yy + half, { tris: 620, h: 0.006, skin: this.F.rigid('hips') });
    if (buckle) { const z = this.front(yy, g); this.put(buckle, at(cut(box([half * 1.35, half * 1.2, 0.009], 0.006), box([half * 0.75, half * 0.6, 0.02], 0.004)), [0, yy, z]), 0.0036, 240, { lo: [-0.07, yy - 0.06, z - 0.03], hi: [0.07, yy + 0.06, z + 0.03], skin: this.F.rigid('hips') }); } return this;
  }
  front(yy, g = 0, x = 0) { let z = 0.3; const f = grow(this.A.torso, g); for (let i = 0; i < 400 && f(x, yy, z) > 0; i++) z -= 0.001; return z; }
  back(yy, g = 0, x = 0) { let z = -0.35; const f = grow(this.A.torso, g); for (let i = 0; i < 400 && f(x, yy, z) > 0; i++) z += 0.001; return z; }
  // the plate over the heart: takes one killing blow, then breaks
  heart(metal, rim, gem, g = 0.018, shape = 'drop') {
    const { F } = this, c = [0.056 * this.w, this.y.chest + 0.105], s = this.type === 'woman' ? 0.056 : 0.068, z = this.front(c[1], g, c[0]);
    const pl = shape === 'drop' ? (a, b) => { const u = abs(a - c[0]) / s, v = abs(b - c[1]) / (s * 1.3); return (Math.pow(Math.pow(u, 1.3) + Math.pow(v, 1.6), 0.66) - 1) * 0.05; } : shape === 'star' ? (a, b) => { const u = abs(a - c[0]) / s, v = abs(b - c[1]) / (s * 1.3); return (Math.sqrt(u) + Math.sqrt(v) - 1.18) * 0.03; } : (a, b) => max(abs(b - c[1]) - s, abs(a - c[0]) * 0.866 + abs(b - c[1]) * 0.5 - s) + 0.012;
    const fr = (a, b, q) => 0.02 - q, lo = [c[0] - 0.13, c[1] - 0.14, 0.02], hi = [c[0] + 0.13, c[1] + 0.14, z + 0.07], put = (m, f, h, t) => F.solid(m, f, lo, hi, h, t, F.rigid('chest'), { group: 'plate' });
    put(metal, cut(I(grow(this.A.torso, g), pl, fr), grow(this.A.torso, g - 0.015)), 0.0038, 750); put(rim, cut(I(grow(this.A.torso, g + 0.0035), (a, b) => abs(pl(a, b) + 0.004) - 0.0036, fr), grow(this.A.torso, g - 0.015)), 0.0032, 750);
    if (gem) put(gem, at(ell([0, 0, 0], [0.013, 0.018, 0.010]), [c[0], c[1], z]), 0.003, 170); return this;
  }
  // a cape on springs, hanging from the shoulders. az: degrees around the body, 180 is the back.
  cape(name, mat, lining, o = {}) {
    const { F, y } = this, az0 = o.az0 ?? 112, az1 = o.az1 ?? 248, n = o.cols || 5, y0 = o.y0 ?? y.shoulder + 0.03, y1 = o.y1 ?? 0.24, rx = o.rx || [0.185 * this.w, 0.40], rz = o.rz || [0.125 * this.d, 0.34], hem = o.hem || (() => 1);
    const cp = (az, v, k = 1) => { const a = az * RAD, w = Math.pow(max(0, v), 0.8), f = 1 + 0.10 * v * sin(a * 9 + 1); return [sin(a) * (rx[0] + (rx[1] - rx[0]) * w) * f * k, y0 + (o.lift ? o.lift(az) : 0) - (y0 - y1) * v * hem(az), -0.02 + cos(a) * (rz[0] + (rz[1] - rz[0]) * w) * f * k]; };
    const st = (az1 - az0) / (n - 1), ids = Array.from({ length: n }, (_, i) => F.chain(name + i + '_', 'chest', [0, 0.27, 0.52, 0.77, 1].map(v => cp(az0 + st * i, v)), { kind: 'ribbon', stiff: 7, fall: 4.4, wind: o.wind ?? 1.4 }));
    const skin = (p, uv) => { const g = clamp((uv[0] - az0) / st, 0, n - 1), i = min(n - 2, Math.floor(g)), f = g - i, t = clamp(uv[1] / 1.02, 0, 0.999) * 4, b = Math.floor(t), h = sst(0, 0.6, t - b), out = new Map(), put = (q, w) => out.set(q, (out.get(q) || 0) + w); for (const [c, w] of [[i, 1 - f], [i + 1, f]]) { put(b ? ids[c][b - 1] : F.byName.chest, w * (1 - h)); put(ids[c][b], w * h); } return out; };
    F.raw(mat, sheet((u, v) => cp(u, v), 34, 14, 0.010, { u: [az0, az1], flip: true }), skin);
    if (lining) F.raw(lining, sheet((u, v) => cp(u, v, 0.965), 34, 14, 0.008, { u: [az0 + 1, az1 - 1], v: [0, 0.988], flip: true }), skin);
    if (o.trim) { F.raw(o.trim, sheet((u, v) => cp(u, v, 1.006), 34, 1, 0.013, { u: [az0, az1], v: [0.945, 0.965], flip: true }), skin); for (const [a, b] of [[az0, az0 + 3], [az1 - 3, az1]]) F.raw(o.trim, sheet((u, v) => cp(u, v, 1.006), 1, 14, 0.014, { u: [a, b], v: [0, 1], flip: true }), skin); }
    return this;
  }
  // a hood that is up: a shell around the hair with a peak, falling onto the shoulders
  hood(mat, trim, o = {}) {
    const { F, H, y } = this, k = H.k, big = o.big || 1, pk = o.peak || [0, 0.292, -0.005], nz = this.w;
    const outer = S(0.05, ell(H.h(0, 0.148, -0.012), [0.124 * k * big, 0.128 * k * big, 0.132 * k * big]), cone(H.h(0, 0.225, 0.0), H.h(...pk), 0.070 * k, 0.012 * k), cone(H.h(0, 0.06, -0.022), [0, y.neck + 0.004, -0.020], 0.112 * k * big, 0.128 * nz), cone([0.09 * nz, y.shoulder + 0.014, -0.02], [-0.09 * nz, y.shoulder + 0.014, -0.02], 0.085 * nz, 0.085 * nz));
    const lean = o.lean ?? 0.20, n = norm([0, -lean, 1]), P = H.h(0, 0.14, o.z ?? 0.082), front = (a, b, c) => dot(sub([a, b, c], P), n) + abs(a) * (o.sweep ?? 0.25), low = o.low ?? y.shoulder - 0.045;
    const inner = grow(outer, -0.013), slit = (a, b, c) => max(abs(a) - 0.016 - max(0, b - y.neck + 0.03) * 0.75, -c, b - y.head - 0.06), shell = I(cut(cut(outer, inner), slit), front, (a, b) => low - b + 0.05 * abs(a) / nz * -1);
    const lo = H.h(-0.17 * big, 0, -0.20), hi = H.h(0.17 * big, 0.36, 0.17); lo[1] = low - 0.03; lo[0] = min(lo[0], -0.22 * nz); hi[0] = -lo[0]; const skin = p => F.torso(p);
    F.solid(mat, shell, lo, hi, 0.0062, 3200, skin);
    if (o.lining) F.solid(o.lining, I(cut(grow(inner, 0.001), grow(inner, -0.006)), (a, b, c) => front(a, b, c) + 0.024, (a, b) => y.head - 0.03 - b), lo, hi, 0.0072, 1400, skin);
    if (trim) F.solid(trim, I(cut(grow(outer, 0.0035), grow(inner, -0.002)), (a, b, c) => abs(front(a, b, c) + 0.010) - 0.010, (a, b) => y.neck + 0.01 - b), lo, hi, 0.0052, 1700, skin);
    return this;
  }
  // a hood or thick cloth lying on the shoulders
  folds(mat, rings, h = 0.0060, tris = 1600) {
    const { y, w } = this, f = S(0.016, ...rings.map(([r, t, dy, tilt, roll = 0, z = -0.006]) => at(torus(r * w, t, 1.05, 1.0), [0, y.neck + dy, z], [tilt, 0, roll])));
    return this.put(mat, bump(f, (a, b, c) => 0.0035 * sin(Math.atan2(a, c) * 8 + b * 120)), h, tris, { lo: [-0.24 * w, y.neck - 0.14, -0.24], hi: [0.24 * w, y.neck + 0.12, 0.24], skin: p => this.F.torso(p) });
  }
  coatFront(open, grow1 = 0.30, y0 = this.y.spine) { return (a, b, c) => max(abs(a) - (open + max(0, b - y0) * grow1), -c + 0.01, this.y.hip - 0.10 - b) * 0.9; }
  finish(extra) { const { H, J } = this, k = H.k; this.F.meta = { eye: H.h(0, 0.102, 0.10), faceBox: [-0.1 * k, J.head[1] - 0.012 * k, 0.2 * k, 0.2 * k], headCenter: H.h(0, 0.150, -0.008), headR: 0.1 * k, height: this.T.height, ...extra }; return this.F; }

  // ---- hair
  chains() {
    const { F, H } = this, k = { kind: 'hair' };
    return { bang: F.chain('bang', 'head', [H.h(0, 0.215, 0.085), H.h(0, 0.120, 0.120)], k), sideL: F.chain('sideL', 'head', [H.h(0.082, 0.16, 0.04), H.h(0.092, 0.0, 0.045)], k), sideR: F.chain('sideR', 'head', [H.h(-0.082, 0.16, 0.04), H.h(-0.092, 0.0, 0.045)], k), top: F.chain('top', 'head', [H.h(0, 0.23, -0.05), H.h(0, 0.31, -0.13)], k), nape: F.chain('nape', 'head', [H.h(0, 0.08, -0.09), H.h(0, -0.03, -0.13)], k) };
  }
  fringe(L, C, o = {}) {                       // locks over the forehead, [az, el, x, y, width]
    for (const [az, el, x, yy, w] of o.locks || [[-2, 60, 0.008, 0.106, 0.044], [18, 58, 0.040, 0.112, 0.046], [-20, 58, -0.036, 0.108, 0.046], [38, 54, 0.068, 0.100, 0.048], [-40, 54, -0.066, 0.102, 0.048], [8, 64, 0.022, 0.128, 0.034], [-12, 62, -0.018, 0.124, 0.034]]) L.put(C.bang, az, el, [x, yy, 0.126 - abs(x) * 0.34], w, { lift: o.lift ?? 0.034 });
    for (const s of [1, -1]) { const e = o.side ?? 0.028; L.put(s > 0 ? C.sideL : C.sideR, s * (o.hood ? 56 : 66), 36, [s * (o.hood ? 0.084 : 0.098), e, o.hood ? 0.072 : 0.056], 0.046, { lift: 0.026, seg: 9, tip: 2.2 }); if (!o.hood) L.put(s > 0 ? C.sideL : C.sideR, s * 82, 30, [s * 0.104, e + 0.012, 0.022], 0.050, { lift: 0.028, seg: 9, tip: 2.2 }); }
  }
  pony(mat, root, path, locks, band, o = {}) {
    const { F, H } = this, P0 = H.h(...root), Pt = [P0, ...path], ids = F.chain('pony', 'head', Pt, { kind: 'tail' }), end = Pt[Pt.length - 1], bend = Pt[2], out = [];
    for (const [x, z, w, dy, bx] of locks) out.push(lock({ a: add(P0, [x * 0.35, 0, 0]), b: [bx * 1.3 + bend[0], bend[1] + 0.04 - z * 0.6, bend[2] * 1.35 + z], c: [end[0] + x * 1.7, end[1] + dy, end[2] + z * 1.4], w, th: 0.52, center: [0, 1.4, -0.10], seg: 16, tip: 2.6, fat: 0.35 }));
    F.raw(mat, join(out), chainSkin(F, 'head', ids, Pt)); if (band) F.solid(band, at(torus(0.028, 0.0095), add(P0, [0, 0.004, -0.010]), [o.tilt ?? 1.15, 0, 0]), add(P0, [-0.06, -0.05, -0.06]), add(P0, [0.06, 0.06, 0.05]), 0.0036, 400, F.rigid('head')); return ids;
  }
}
const PONY = [[0, 0, 0.115, -0.05, 0], [0.035, 0.010, 0.092, 0.03, 0.05], [-0.035, 0.010, 0.092, -0.01, -0.05], [0.060, 0.020, 0.072, 0.13, 0.090], [-0.060, 0.020, 0.072, 0.10, -0.090], [0.020, -0.035, 0.088, 0.05, 0.025], [-0.022, -0.035, 0.088, 0.10, -0.025], [0.050, 0.040, 0.054, 0.26, 0.07], [-0.050, 0.040, 0.054, 0.22, -0.07]];
const SKIN = { kind: 'skin', rim: 0.5 }, HAIR = g => ({ kind: 'hair', gloss: 1, glow: g }), METAL = { kind: 'metal', gloss: 1 }, SHEEN = { gloss: 0.3 };

// ============================================================ picture 2: red ponytail, green cloak over one shoulder
export function crimson() {
  const t = new Tailor('crimson', 'woman', [['skin', '#ffe6d8', '#dc9f9c', SKIN], ['hair', '#d8323a', '#7c1830', HAIR('#ff8a70')], ['white', '#f7f3ec', '#b3a8c0'], ['leather', '#5d3330', '#2f1a22', SHEEN], ['pants', '#ece0cd', '#a6938f'], ['boot', '#4a2b2c', '#26151e', SHEEN], ['cloak', '#2f6d47', '#173a37'], ['lining', '#1f4d3a', '#102a2c'], ['gold', '#e2b45c', '#8f6236', { gloss: 0.7 }], ['steel', '#d5dde8', '#7a849c', METAL], ['gem', '#ff9a4a', '#b4462a', { gloss: 1, glow: '#401808' }]]), { F, J, y, A, H } = t;
  const ribs = f => bump(f, (a, b, c) => -0.0022 * abs(sin(Math.atan2(a, c) * 17)));
  t.trunk('white', 0.006, 1.03, y.shoulder + 0.05, { with: ribs, tris: 1700, h: 0.006 }).collar('white', 0.048, 0.006);
  const sl = t.sleeve(0.060, 0.056, 0.050, 1.42, { open: 1 }); t.arm('white', sl, 0.0062, 1700);
  t.arm('white', t.band(t.sleeve(0.060, 0.056, 0.050, 1.42, { wrinkle: false }), 0.085, 0.020, 'fore', 0.005), 0.0052, 600);
  t.arm('skin', mirror(I(A.arm, (a, b, c) => 0.06 - along(J.elbow, J.fdir)(a, b, c))), 0.0052, 600);
  gloves(F, 'skin', { tris: 2200 });
  // corset with three buckles
  t.trunk('leather', 0.014, 1.005, 1.165, { tris: 1100, h: 0.006 }); for (const h of [1.135, 1.090, 1.045]) { const z = t.front(h, 0.014); for (const s of [1, -1]) t.put('gold', at(cut(box([0.010, 0.011, 0.005], 0.003), box([0.005, 0.006, 0.02], 0.002)), [s * 0.026, h, z]), 0.0026, 130, { lo: [-0.05, h - 0.02, z - 0.02], hi: [0.05, h + 0.02, z + 0.02] }); t.put('boot', at(box([0.034, 0.0045, 0.004], 0.002), [0, h, z]), 0.0026, 120, { lo: [-0.05, h - 0.02, z - 0.02], hi: [0.05, h + 0.02, z + 0.02] }); }
  trousers(F, 'pants', A, { k: 0.94, r0: 0.094, r1: 0.082, top: 0.560, end: 0.475, bulge: 0.090, tris: 1900 });
  t.belt('boot', 0.972, 0.019, 0.026, 'gold');
  t.put('leather', U(at(box([0.036, 0.040, 0.020], 0.010), [0.138, 0.925, 0.055], [0, 0.9, 0]), at(box([0.012, 0.075, 0.012], 0.006), [0.165, 0.845, 0.040])), 0.0052, 420, { lo: [0.05, 0.74, -0.02], hi: [0.23, 1.0, 0.13], skin: F.rigid('hips') });
  boots(F, { boot: 'boot', sole: 'leather', cuff: 'leather' }, { top: 0.520, r0: 0.062, r1: 0.036, k: 0.92, slim: 1, cuffR: 0.070, cuffH: 0.018, tris: 1700 });
  // cloak: folds at the neck, over the left shoulder, long down the back
  t.folds('cloak', [[0.088, 0.024, 0.004, 0.18, -0.06], [0.112, 0.026, -0.030, 0.26, -0.12, 0.0]]);
  const on = p => new Map([[F.byName.armL, 0.45], [F.byName.clavL, 0.35], [F.byName.chest, 0.20]]), drape = cone(add(J.arm, [-0.02, 0.012, -0.006]), add(J.arm, J.dir, 0.13), 0.070, 0.088);
  t.put('cloak', I(cut(drape, grow(drape, -0.012)), (a, b, c) => along(J.arm, J.dir)(a, b, c) - 0.125), 0.0060, 900, { lo: [0.02, 1.10, -0.14], hi: [0.36, 1.48, 0.14], skin: on });
  t.put('gold', I(grow(drape, 0.003), (a, b, c) => abs(along(J.arm, J.dir)(a, b, c) - 0.112) - 0.006), 0.0048, 420, { lo: [0.02, 1.10, -0.14], hi: [0.36, 1.48, 0.14], skin: on });
  t.cape('cloak', 'cloak', 'lining', { az0: 88, az1: 240, cols: 6, y1: 0.16, trim: 'gold', rx: [0.170, 0.40], rz: [0.120, 0.34] });
  t.put('gold', at(ell([0, 0, 0], [0.020, 0.018, 0.010]), [0.082, y.neck - 0.050, 0.105]), 0.0032, 220, { lo: [0.03, y.neck - 0.10, 0.05], hi: [0.13, y.neck, 0.14], skin: F.rigid('chest') });
  t.heart('steel', 'gold', 'gem', 0.017);
  reseed(41); cap(F, H, 'hair', { lineY: 0.204, lean: 0.36, low: 0.035 }); const L = lockSet(F, H, 'hair'), C = t.chains(); t.fringe(L, C, { side: -0.030 });
  for (const s of [1, -1]) { L.put(s > 0 ? C.sideL : C.sideR, s * 72, 26, [s * 0.150, 0.070, 0.020], 0.040, { lift: 0.030 }); L.put(s > 0 ? C.sideL : C.sideR, s * 58, 40, [s * 0.096, -0.070, 0.070], 0.036, { lift: 0.030, seg: 11, tip: 2.4 }); }
  for (let i = 0; i < 9; i++) { const az = 90 + i * 22.5; L.put(C.top, az, 14 + (i % 2) * 20, [sin(az * RAD) * 0.030, 0.246, -0.086 + cos(az * RAD) * 0.02], 0.062, { lift: 0.016, tip: 2.6, th: 0.3 }); }
  L.done(); { const P = H.h(0, 0.262, -0.098), k = H.k; F.solid('hair', bump(at(ell([0, 0, 0], [0.050 * k, 0.062 * k, 0.050 * k]), P, [-0.75, 0, 0]), (a, b, c) => 0.0050 * sin(Math.atan2(a, c - P[2] + (b - P[1]) * 0.8) * 9)), add(P, [-0.1, -0.1, -0.1]), add(P, [0.1, 0.1, 0.1]), 0.0052, 900, F.rigid('head')); }
  t.pony('hair', [0, 0.244, -0.082], [[0, 1.830, -0.170], [0.01, 1.720, -0.275], [0.02, 1.540, -0.330], [0.03, 1.330, -0.345], [0.05, 1.090, -0.335], [0.08, 0.830, -0.310]], PONY.map(([x, z, w, dy, bx]) => [x * 1.25, z, w * 1.25, dy, bx * 1.3]), 'boot');
  return t.finish();
}

// ============================================================ picture 3: the bearded brawler in a half white, half yellow quilted coat
export function brawler() {
  const t = new Tailor('brawler', 'giant', [['skin', '#b0754f', '#6d3f3c', SKIN], ['buzz', '#8d90a0', '#5c5c74'], ['beard', '#2b2830', '#17141f', { kind: 'hair', gloss: 0.5, glow: '#5a5868' }], ['cream', '#eee6d6', '#a79a9c'], ['ochre', '#d9a238', '#8c5a30'], ['stitch', '#8f7d64', '#5c4a4a'], ['skirt', '#a18654', '#5f4a40'], ['dark', '#4a3f3c', '#28202a'], ['leather', '#6b4030', '#381f24', SHEEN], ['boot', '#8a4a30', '#4a2428', SHEEN], ['steel', '#c5cbd6', '#6f7890', METAL]]), { F, J, y, A, H } = t, s0 = add(J.arm, J.dir, 0.02);
  t.arm('skin', flip(I(A.arm, (a, b, c) => -a)), 0.0072, 1500);
  const quilt = f => bump(f, (a, b, c) => { const u = (a + b) * 13, v = (a - b) * 13; return 0.010 * Math.exp(-14 * min(abs(sin(u * PI)), abs(sin(v * PI)))) - 0.001; }), coat = S(0.03, I(grow(A.torso, 0.022), slab(1.03, y.neck + 0.02)), mirror(I(sphere(J.arm, 0.090), (a, b, c) => along(s0, J.dir)(a, b, c) - 0.02)));
  t.put('cream', quilt(I(coat, (a, b, c) => a)), 0.0066, 3000); t.put('ochre', quilt(I(coat, (a, b, c) => -a)), 0.0066, 3000);
  t.put('cream', at(cut(cyl(0.106, 0.034, 0.014), cyl(0.086, 0.06)), [0, y.neck + 0.018, -0.008], [0.20, 0, 0]), 0.0056, 900, { skin: p => F.torso(p) });
  t.put('steel', at(box([0.020, 0.020, 0.007], 0.004), [0, y.neck - 0.050, t.front(y.neck - 0.05, 0.022) + 0.004], [0.3, 0, PI / 4]), 0.0032, 200, { lo: [-0.05, y.neck - 0.10, 0.02], hi: [0.05, y.neck, 0.22], skin: F.rigid('chest') });
  // one full sleeve on the left, bare right arm with wraps
  const sl = t.sleeve(0.098, 0.088, 0.060, 1.35), left = f => I(mirror(f), (a, b, c) => -a), right = f => I(mirror(f), (a, b, c) => a), wrap = g => bump(grow(A.arm, g), (a, b, c) => 0.0030 * sin(along(J.elbow, J.fdir)(abs(a), b, c) * 190 + c * 30));
  t.arm('cream', left(sl), 0.0072, 1500);
  const fore = (t0, t1) => mirror((a, b, c) => { const q = along(J.elbow, J.fdir)(a, b, c); return max(t0 - q, q - t1); });
  t.arm('cream', left(I(wrap(0.013), fore(0.06, 0.235))), 0.0058, 1100); t.arm('dark', right(I(wrap(0.013), fore(0.0, 0.235))), 0.0058, 1200); t.arm('dark', left(I(grow(A.arm, 0.030), fore(0.055, 0.080))), 0.0060, 500);
  gloves(F, 'skin', { tris: 2400 });
  t.belt('leather', 1.040, 0.026, 0.034, 'steel'); t.put('dark', I(grow(A.torso, 0.036), (a, b, c) => abs(b - 1.005 + a * 0.16) - 0.012), 0.006, 700, { skin: F.rigid('hips') });
  t.put('leather', mirror(at(box([0.040, 0.050, 0.026], 0.012), [0.190, 0.965, 0.070], [0, 0.95, 0])), 0.0058, 520, { lo: [-0.29, 0.86, -0.02], hi: [0.29, 1.06, 0.17], skin: F.rigid('hips') });
  trousers(F, 'dark', A, { k: 1.18, r0: 0.100, r1: 0.090, top: 0.430, end: 0.330, bulge: 0.098, tris: 1900 });
  skirt(F, { y0: 1.030, y1: 0.660, r0: [0.186, 0.150], r1: [0.262, 0.232], angles: [8, 55, 105, 165, 195, 255, 305, 352], arcs: [[6, 176], [184, 354]], bones: 2, mat: 'skirt', trim: 'stitch', flute: 0.012 });
  boots(F, { boot: 'boot', sole: 'dark', cuff: 'boot' }, { k: 1.26, top: 0.360, r0: 0.066, r1: 0.050, cuffR: 0.084, cuffH: 0.030, tris: 1700 });
  t.heart('steel', 'leather', null, 0.036, 'hex');
  cap(F, H, 'buzz', { lineY: 0.186, lean: 0.34, low: 0.060 });
  const n = H.h(0, 0, 0)[1]; F.solid('beard', I(grow(H.soft, 0.0060), (a, b, c) => { const u = (b - n) / H.k, x = abs(a) / H.k; return max(u - (0.040 + 0.72 * max(0, x - 0.030) + 0.003 * sin(x * 280)), 0) - (u < 0.2 && x > 0.03 ? 0 : 0) + (u - (0.040 + 0.72 * max(0, x - 0.030)) < 0 ? -0.01 : 0); }, (a, b, c) => 0.012 - (c - J.head[2])), H.h(-0.1, -0.03, -0.02), H.h(0.1, 0.13, 0.12), 0.0032, 1100, F.rigid('head'));
  F.raw('beard', join([[0, 0.044], [0.020, 0.034], [-0.020, 0.034]].map(([x, w]) => lock({ a: H.h(x, 0.022, 0.062), b: H.h(x * 1.1, 0.0, 0.080), c: H.h(x * 0.5, -0.034 + abs(x) * 0.5, 0.072), w: w * H.k, center: H.h(0, 0.02, 0), th: 0.6 }))), hairSkin(F, []));
  F.raw('beard', join([1, -1].map(s => lock({ a: H.h(s * 0.002, 0.057, 0.100), b: H.h(s * 0.026, 0.062, 0.100), c: H.h(s * 0.050, 0.022, 0.082), w: 0.021 * H.k, center: H.h(0, 0.05, 0), th: 0.5 }))), hairSkin(F, []));
  return t.finish();
}

// ============================================================ picture 4: pale bob, white field coat, hood in violet
export function courier() {
  const t = new Tailor('courier', 'woman', [['skin', '#ffeadf', '#dba6b0', SKIN], ['hair', '#dcd6ee', '#9790c4', HAIR('#ffffff')], ['coat', '#f6f7fb', '#a9abc8'], ['navy', '#262a4a', '#14152c'], ['violet', '#6a58d8', '#3a2a8c'], ['black', '#26252f', '#14131c', SHEEN], ['boot', '#1f1e29', '#101018', { gloss: 0.5 }], ['steel', '#c9d0e2', '#737c9c', METAL], ['gem', '#b48cff', '#6a3cc8', { gloss: 1, glow: '#241048' }]]), { F, J, y, A, H } = t;
  t.trunk('black', 0.005, 0.95, y.shoulder + 0.05, { tris: 900 }).collar('navy', 0.052, 0.007); t.put('steel', at(box([0.003, 0.055, 0.004], 0.002), [0, y.neck - 0.02, 0.058]), 0.003, 120, { lo: [-0.02, y.neck - 0.09, 0.03], hi: [0.02, y.neck + 0.05, 0.09], skin: p => F.torso(p) });
  const open = t.coatFront(0.008, 0.10, y.chest - 0.02), body0 = S(0.04, grow(A.torso, 0.017), mirror(sphere(J.arm, 0.062))), coat = cut(I(body0, slab(0.950, y.neck + 0.02)), (a, b, c) => max(abs(a) - 0.010 - max(0, 1.19 - b) * 0.34, -c + 0.01), 0.006);
  t.put('coat', coat, 0.0066, 2600); t.put('navy', I(grow(coat, 0.003), (a, b, c) => max(abs(abs(a) - 0.070) - 0.009, abs(b - 1.075 - abs(a) * 0.1) - 0.010, -c)), 0.0046, 260);
  const sl = t.sleeve(0.064, 0.074, 0.084, 1.62), sl0 = t.sleeve(0.064, 0.074, 0.084, 1.62, { wrinkle: false }); t.arm('coat', sl, 0.0066, 2200);
  t.arm('navy', mirror(cut(I(cone(add(J.elbow, J.fdir, 0.12), add(J.elbow, J.fdir, 0.20), 0.066, 0.048), (a, b, c) => along(add(J.elbow, J.fdir, 0.192), J.fdir)(a, b, c), (a, b, c) => 0.135 - along(J.elbow, J.fdir)(a, b, c)), cone(add(J.elbow, J.fdir, 0.17), add(J.elbow, J.fdir, 0.24), 0.028, 0.050))), 0.0052, 700);
  t.arm('violet', mirror(I(cone(add(J.elbow, J.fdir, 0.12), add(J.elbow, J.fdir, 0.20), 0.050, 0.041), (a, b, c) => abs(along(J.elbow, J.fdir)(a, b, c) - 0.196) - 0.006)), 0.0046, 360);
  t.arm('navy', mirror(at(box([0.012, 0.044, 0.030], 0.006), add(add(J.arm, J.dir, 0.105), [0.046, 0.046, 0]), [0, 0, PI / 4])), 0.0050, 520); t.arm('navy', t.band(sl0, 0.066, 0.008, 'arm', 0.005), 0.005, 500);
  gloves(F, 'skin', { tris: 2200 });
  // the hood lying on the shoulders, violet inside
  t.folds('navy', [[0.112, 0.030, 0.010, 0.16, 0, -0.010], [0.134, 0.026, -0.016, 0.24, 0, -0.012]]); t.folds('violet', [[0.092, 0.020, 0.026, 0.18, 0, -0.012]], 0.0056, 700);
  t.put('navy', at(ell([0, 0, 0], [0.095, 0.075, 0.042]), [0, y.neck - 0.045, t.back(y.neck - 0.08, 0.02) - 0.020], [-0.25, 0, 0]), 0.006, 700, { lo: [-0.14, y.neck - 0.16, -0.24], hi: [0.14, y.neck + 0.06, -0.04], skin: F.rigid('chest') });
  t.belt('black', 0.985, 0.014, 0.020, 'steel');
  trousers(F, 'black', A, { k: 0.96, r0: 0.094, r1: 0.088, top: 0.440, end: 0.345, bulge: 0.096, tris: 1900 });
  boots(F, { boot: 'boot', sole: 'navy', cuff: 'black' }, { top: 0.380, r0: 0.056, r1: 0.038, k: 0.98, cuffR: 0.060, cuffH: 0.014, tris: 1700 });
  const angs = [16, 58, 100, 142, 172]; skirt(F, { y0: 1.000, y1: 0.400, r0: [0.150, 0.128], r1: [0.292, 0.262], angles: [...angs, ...angs.map(a => 360 - a).reverse()], arcs: [[14, 174], [186, 346]], mat: 'coat', trim: 'navy', flute: 0.012 });
  skirt(F, { name: 'in', y0: 0.990, y1: 0.420, r0: [0.140, 0.118], r1: [0.276, 0.246], angles: [...angs, ...angs.map(a => 360 - a).reverse()], arcs: [[15, 173], [187, 345]], mat: 'violet', thick: 0.006, flute: 0.012 });
  t.heart('steel', 'navy', 'gem', 0.026);
  reseed(43); cap(F, H, 'hair', { lineY: 0.200, lean: 0.34, low: 0.030 }); const L = lockSet(F, H, 'hair'), C = t.chains();
  t.fringe(L, C, { side: -0.024, locks: [[0, 62, 0.004, 0.120, 0.050], [16, 60, 0.032, 0.116, 0.050], [-16, 60, -0.030, 0.118, 0.050], [32, 56, 0.060, 0.106, 0.050], [-32, 56, -0.058, 0.108, 0.050], [48, 50, 0.082, 0.084, 0.048], [-48, 50, -0.082, 0.084, 0.048], [6, 70, 0.018, 0.142, 0.036]] });
  for (const [el, n, r, end] of [[52, 11, 0.112, -0.030], [30, 12, 0.108, -0.044], [8, 11, 0.098, -0.050]]) for (let i = 0; i < n; i++) { const az = 62 + 236 * i / (n - 1), a = az * RAD; L.put(az < 130 ? C.sideL : az > 230 ? C.sideR : C.nape, az, el, [sin(a) * r, end + rnd() * 0.012, cos(a) * r - 0.012], 0.062, { via: [sin(a) * 0.140, 0.10, cos(a) * 0.142 - 0.006], seg: 10, tip: 3.2, th: 0.34 }); }
  L.done(); return t.finish();
}

// ============================================================ picture 5: white ponytail with a black bow, long white coat over black
export function winter() {
  const t = new Tailor('winter', 'woman', [['skin', '#ffece4', '#d9a8ae', SKIN], ['hair', '#f1f2f8', '#a9adc6', HAIR('#ffffff')], ['coat', '#eceff5', '#9da3bb'], ['black', '#25252e', '#13121a', SHEEN], ['under', '#30303a', '#191821'], ['red', '#b3252f', '#5c1220'], ['ribbon', '#1d1c26', '#0e0d15'], ['steel', '#dfe5ee', '#7f89a4', METAL], ['gem', '#ff4a55', '#a01428', { gloss: 1, glow: '#480810' }]]), { F, J, y, A, H } = t;
  t.trunk('black', 0.007, 0.93, y.shoulder + 0.05, { tris: 1300, with: f => bump(f, (a, b, c) => -0.0016 * abs(sin(a * 60))) }).collar('black', 0.050, 0.007);
  for (const h of [1.012, 1.050]) t.put('under', I(grow(A.torso, 0.016), (a, b, c) => abs(b - h + a * (h > 1.03 ? 0.18 : -0.14)) - 0.012), 0.0056, 600); t.put('steel', U(...[0, 1, 2, 3, 4].map(i => at(ell([0, 0, 0], [0.007, 0.011, 0.005]), [0.040, 1.02 - i * 0.030, t.front(1.0, 0.018, 0.04)])), at(box([0.013, 0.013, 0.004], 0.003), [0.040, 1.045, t.front(1.04, 0.018, 0.04)], [0, 0, PI / 4])), 0.0034, 420, { lo: [0.0, 0.86, 0.05], hi: [0.08, 1.08, 0.18], skin: F.rigid('hips') });
  const body0 = S(0.04, grow(A.torso, 0.021), mirror(sphere(J.arm, 0.066))), wedge = (a, b, c) => max(abs(a) - 0.058 - max(0, b - 1.10) * 0.10, -c + 0.005), coat = cut(I(body0, slab(0.960, y.neck + 0.005)), wedge, 0.006); t.put('coat', coat, 0.0066, 2500);
  // wide lapels, dark inside, and a standing collar behind the neck
  t.put('black', I(grow(coat, 0.004), grow(wedge, 0.014), slab(1.0, y.neck)), 0.005, 700); const lap = I(cut(grow(body0, 0.014), grow(body0, 0.004)), (a, b, c) => abs(abs(a) - 0.098) - 0.040 + max(0, 1.27 - b) * 0.9, (a, b, c) => -c + 0.01 - (b > y.shoulder ? 0.05 : 0), slab(1.215, y.neck + 0.03)); t.put('coat', lap, 0.0056, 900);
  t.put('coat', I(at(cut(cyl(0.112, 0.044, 0.008), cyl(0.096, 0.06)), [0, y.neck + 0.005, -0.016], [0.26, 0, 0]), (a, b, c) => c - 0.02), 0.0054, 700, { skin: p => F.torso(p) });
  const sl = t.sleeve(0.066, 0.076, 0.104, 1.50, { open: 1 }); t.arm('coat', sl, 0.0066, 2300); t.arm('steel', t.band(t.sleeve(0.066, 0.076, 0.104, 1.50, { wrinkle: false }), 0.098, 0.004, 'fore', 0.004), 0.0046, 420);
  t.arm('black', mirror(S(0.02, I(grow(A.arm, 0.006), (a, b, c) => 0.02 - along(J.elbow, J.fdir)(a, b, c)))), 0.0056, 800); gloves(F, 'black', { cuff: 'black', tris: 2300 });
  // cross brooch
  const cz = t.front(y.neck - 0.045, 0.012); t.put('steel', U(at(box([0.026, 0.0045, 0.004], 0.002), [0, y.neck - 0.042, cz]), at(box([0.0045, 0.030, 0.004], 0.002), [0, y.neck - 0.050, cz])), 0.0028, 220, { lo: [-0.05, y.neck - 0.10, cz - 0.03], hi: [0.05, y.neck, cz + 0.03], skin: F.rigid('chest') });
  // wide black trousers down to the boots
  const leg = mirror(S(0.045, I(grow(A.torso, 0.009), slab(0.80, 1.02)), cone([0.078, 0.92, -0.004], [0.092, 0.52, 0.006], 0.092, 0.078), cone([0.092, 0.52, 0.006], [0.098, 0.14, -0.004], 0.078, 0.092))); t.put('under', I(bump(leg, (a, b, c) => 0.003 * sin(abs(a) * 120 + c * 60)), slab(0.115, 1.0)), 0.0085, 2000, { lo: [-0.25, 0.08, -0.18], hi: [0.25, 1.04, 0.18], skin: t.legs });
  boots(F, { boot: 'ribbon', sole: 'red' }, { top: 0.20, r0: 0.048, r1: 0.036, k: 0.92, slim: 1, tris: 1300 });
  const angs = [28, 66, 104, 142, 172], both = [...angs, ...angs.map(a => 360 - a).reverse()]; skirt(F, { y0: 1.005, y1: 0.290, r0: [0.156, 0.134], r1: [0.330, 0.300], angles: both, arcs: [[26, 174], [186, 334]], mat: 'coat', trim: 'steel', flute: 0.013 });
  skirt(F, { name: 'in', y0: 0.990, y1: 0.170, r0: [0.146, 0.124], r1: [0.330, 0.300], angles: both, arcs: [[28, 173], [187, 332]], mat: 'black', trim: 'red', thick: 0.008, flute: 0.013 });
  t.heart('steel', 'black', 'gem', 0.024, 'star');
  reseed(47); cap(F, H, 'hair', { lineY: 0.204, lean: 0.36, low: 0.035 }); const L = lockSet(F, H, 'hair'), C = t.chains(); t.fringe(L, C, { side: -0.060, locks: [[-2, 62, 0.004, 0.090, 0.040], [14, 60, 0.032, 0.104, 0.046], [-18, 60, -0.034, 0.098, 0.046], [34, 56, 0.062, 0.096, 0.048], [-36, 56, -0.062, 0.092, 0.048], [6, 66, 0.018, 0.124, 0.034]] });
  for (const s of [1, -1]) { const P = [H.h(s * 0.086, 0.150, 0.040), [s * 0.108, 1.50, 0.060], [s * 0.112, 1.36, 0.082], [s * 0.110, 1.22, 0.090]], ch = F.chain('front' + (s > 0 ? 'L' : 'R'), 'head', P, { kind: 'tail', stiff: 13 }); L.put(ch, s * 60, 40, [s * 0.104, -0.250, 0.086], 0.040, { via: [s * 0.122, 0.05, 0.064], seg: 13, tip: 2.6 }); L.put(ch, s * 72, 36, [s * 0.108, -0.180, 0.060], 0.036, { via: [s * 0.124, 0.05, 0.040], seg: 12, tip: 2.6 }); }
  for (let i = 0; i < 9; i++) { const az = 90 + i * 22.5; L.put(C.top, az, 14 + (i % 2) * 20, [sin(az * RAD) * 0.030, 0.240, -0.090 + cos(az * RAD) * 0.02], 0.062, { lift: 0.016, tip: 2.6, th: 0.3 }); }
  { const P = H.h(0, 0.262, -0.098), k = H.k; F.solid('hair', bump(at(ell([0, 0, 0], [0.050 * k, 0.062 * k, 0.050 * k]), P, [-0.75, 0, 0]), (a, b, c) => 0.0050 * sin(Math.atan2(a, c - P[2] + (b - P[1]) * 0.8) * 9)), add(P, [-0.1, -0.1, -0.1]), add(P, [0.1, 0.1, 0.1]), 0.0052, 900, F.rigid('head')); } L.done();
  t.pony('hair', [0, 0.238, -0.086], [[0, 1.790, -0.180], [0, 1.690, -0.270], [-0.01, 1.520, -0.315], [-0.01, 1.330, -0.328], [-0.02, 1.110, -0.320], [-0.03, 0.880, -0.300]], PONY.map(([x, z, w, dy, bx]) => [x * 1.1, z, w * 1.12, dy, bx * 1.1]), 'gem');
  const R = H.h(0, 0.236, -0.100); F.raw('ribbon', join([1, -1].flatMap(s => [lock({ a: add(R, [0, 0, -0.01]), b: add(R, [s * 0.075, 0.055, -0.02]), c: add(R, [s * 0.110, 0.012, -0.01]), w: 0.060, center: H.h(0, 0.15, 0), th: 0.35, tip: 3.4 }), lock({ a: add(R, [s * 0.11, 0.014, -0.012]), b: add(R, [s * 0.06, -0.035, -0.02]), c: add(R, [0, 0, -0.012]), w: 0.044, center: H.h(0, 0.15, 0), th: 0.35, tip: 3.4 })])), hairSkin(F, []));
  for (const s of [1, -1]) ribbon(F, 'bow' + (s > 0 ? 'L' : 'R'), 'head', 'ribbon', [add(R, [s * 0.01, 0, -0.012]), add(R, [s * 0.075, -0.06, -0.04]), add(R, [s * 0.105, -0.15, -0.05]), add(R, [s * 0.115, -0.24, -0.05])], 0.034, { across: [0.8, 0.2 * s, 0.4] });
  return t.finish();
}

// ============================================================ picture 8: white and gold hood, long dark braids
export function saint() {
  const t = new Tailor('saint', 'woman', [['skin', '#8a5236', '#4f2a30', SKIN], ['hair', '#242338', '#12111f', HAIR('#5a6090')], ['robe', '#f8f1e2', '#b5a49c'], ['gold', '#e0b058', '#8c5c34', { gloss: 0.9 }], ['tan', '#a88a68', '#66505a'], ['dark', '#292838', '#151420'], ['wrap', '#2a2430', '#16121c'], ['steel', '#f0dca0', '#a07a46', METAL], ['gem', '#ff9030', '#c0481c', { gloss: 1, glow: '#401806' }]]), { F, J, y, A, H } = t;
  t.arm('skin', mirror(I(A.arm, (a, b, c) => -along(J.arm, J.dir)(a, b, c) + 0.01)), 0.0060, 1500); t.trunk('dark', 0.005, 1.25, y.shoulder + 0.05, { tris: 800 }).collar('dark', 0.044, 0.006);
  const neckline = (a, b, c) => b - (y.shoulder - 0.045 - 0.030 * cos(a * 16) * (c > 0 ? 1 : 0)); const bod = I(grow(A.torso, 0.012), (a, b, c) => max(1.0 - b, neckline(a, b, c))); t.put('robe', bod, 0.0064, 1700); t.put('gold', I(grow(A.torso, 0.0155), (a, b, c) => abs(neckline(a, b, c)) - 0.006), 0.0048, 700);
  for (const s of [1, -1]) t.put('gold', at(ell([0, 0, 0], [0.030, 0.009, 0.006]), [s * 0.030, y.shoulder - 0.062, t.front(y.shoulder - 0.062, 0.017, 0.03)], [0, 0, s * 0.5]), 0.0030, 160, { lo: [-0.07, y.shoulder - 0.10, 0.02], hi: [0.07, y.shoulder - 0.02, 0.18], skin: F.rigid('chest') }); t.put('gem', at(ell([0, 0, 0], [0.007, 0.018, 0.006]), [0, y.shoulder - 0.092, t.front(y.shoulder - 0.09, 0.016)]), 0.003, 140, { lo: [-0.03, y.shoulder - 0.14, 0.02], hi: [0.03, y.shoulder - 0.05, 0.2], skin: F.rigid('chest') });
  // bell sleeves that start below the bare shoulder
  const sl = t.sleeve(0.048, 0.068, 0.112, 1.42, { open: 1, from: 0.085 }), plainSl = t.sleeve(0.048, 0.068, 0.112, 1.42, { wrinkle: false, from: 0.085 }); t.arm('robe', sl, 0.0064, 2100); t.arm('gold', t.band(plainSl, 0.082, 0.009, 'fore', 0.004), 0.0048, 800); t.arm('gold', t.band(plainSl, 0.094, 0.006, 'arm', 0.005), 0.0048, 500);
  t.arm('wrap', mirror(I(grow(A.arm, 0.004), (a, b, c) => 0.11 - along(J.elbow, J.fdir)(a, b, c))), 0.0052, 600); gloves(F, 'skin', { tris: 2200 });
  // gold lattice belt and the hanging panel
  t.trunk('dark', 0.017, 0.992, 1.082, { tris: 700, h: 0.006 }); const lat = (a, b, c) => { const u = Math.atan2(a, c) * 0.13, q = b - 1.037; return min(abs(abs(q) - 0.042) - 0.0055, abs(sin((u + q) * 62)) / 62 - 0.0040, abs(sin((u - q) * 62)) / 62 - 0.0040); }; t.put('gold', I(grow(A.torso, 0.022), slab(0.989, 1.085), lat), 0.0046, 2600);
  skirt(F, { name: 'pan', y0: 0.990, y1: 0.745, r0: [0.152, 0.134], r1: [0.182, 0.178], angles: [-24, 0, 24], arcs: [[-23, 23]], bones: 1, mat: 'tan', trim: 'gold', flute: 0, hem: az => 1 - abs(az) / 32 });
  const angs = [14, 58, 100, 142, 172], both = [...angs, ...angs.map(a => 360 - a).reverse()]; skirt(F, { y0: 1.000, y1: 0.330, r0: [0.146, 0.126], r1: [0.330, 0.300], angles: both, arcs: [[12, 174], [186, 348]], mat: 'robe', trim: 'gold', flute: 0.016, hem: az => 1 + 0.09 * cos(az * RAD * 5) });
  trousers(F, 'dark', A, { k: 0.96, r0: 0.094, r1: 0.090, top: 0.400, end: 0.300, bulge: 0.098, tris: 1800 });
  boots(F, { boot: 'wrap', sole: 'gold' }, { top: 0.330, r0: 0.048, r1: 0.036, k: 0.92, slim: 1, tris: 1400 }); t.put('gold', mirror(I(grow(cone([J.knee[0], 0.33, 0.0], [J.knee[0], 0.09, -0.012], 0.052, 0.040), 0.003), (a, b, c) => { const u = Math.atan2(a - J.knee[0], c) * 0.05; return min(abs(sin((b + u) * 38)) / 38, abs(sin((b - u) * 38)) / 38) - 0.003; }, slab(0.12, 0.31))), 0.0046, 1000, { lo: [-0.2, 0.08, -0.1], hi: [0.2, 0.34, 0.1], skin: t.legs });
  t.cape('veil', 'robe', 'tan', { az0: 118, az1: 242, y1: 0.30, y0: y.shoulder + 0.022, rx: [0.155, 0.36], rz: [0.128, 0.36], trim: 'gold', wind: 1.2 });
  t.heart('steel', 'gold', 'gem', 0.021); t.hood('robe', 'gold', { peak: [0, 0.276, 0.010], z: 0.066, lean: 0.10, sweep: 0.42, lining: 'dark', low: y.shoulder - 0.02 });
  reseed(53); cap(F, H, 'hair', { lineY: 0.196, lean: 0.36, low: 0.03 }); const L = lockSet(F, H, 'hair'), C = t.chains();
  for (const s of [1, -1]) { L.put(C.bang, s * 5, 60, [s * 0.052, 0.158, 0.104], 0.046, { lift: 0.022 }); L.put(C.bang, s * 14, 54, [s * 0.080, 0.110, 0.082], 0.048, { lift: 0.022 }); L.put(s > 0 ? C.sideL : C.sideR, s * 46, 44, [s * 0.092, 0.040, 0.066], 0.046, { lift: 0.022, seg: 9, tip: 2.4 }); } L.done();
  // braids: a chain of plaited lumps from behind the cheeks over the chest
  for (const s of [1, -1]) { const P = [H.h(s * 0.080, 0.050, 0.058), [s * 0.112, y.neck + 0.010, 0.105], [s * 0.128, 1.290, 0.150], [s * 0.150, 1.170, 0.152], [s * 0.172, 1.050, 0.146], [s * 0.190, 0.930, 0.140]], ch = F.chain('braid' + (s > 0 ? 'L' : 'R'), 'head', P, { kind: 'tail', stiff: 11 }), lumps = [], N = 19;
    const pt = q => { const u = q * (P.length - 1), i = min(P.length - 2, Math.floor(u)); return mix(P[i], P[i + 1], u - i); };
    for (let i = 0; i < N; i++) { const q = i / (N - 1), c = pt(q * 0.94), r = 0.0235 * (1 - 0.35 * q); lumps.push(at(ell([0, 0, 0], [r * 0.95, r * 1.25, r * 0.85]), add(c, [(i % 2 ? 1 : -1) * r * 0.42, 0, 0]), [0, 0, (i % 2 ? 1 : -1) * 0.65])); }
    const lo = [min(...P.map(p => p[0])) - 0.05, 0.86, 0.0], hi = [max(...P.map(p => p[0])) + 0.05, P[0][1] + 0.05, 0.22]; F.solid('hair', U(...lumps), lo, hi, 0.0056, 1700, chainSkin(F, 'head', ch, P)); const e = P[P.length - 1]; F.solid('gold', at(torus(0.012, 0.006), pt(0.93), [0, 0, 0]), add(e, [-0.05, -0.03, -0.05]), add(e, [0.05, 0.08, 0.05]), 0.0036, 260, chainSkin(F, 'head', ch, P)); F.raw('hair', join([0, 1, -1].map(k => lock({ a: pt(0.93), b: add(e, [k * 0.012, -0.03, 0]), c: add(e, [k * 0.016, -0.085, 0]), w: 0.022, center: [0, 1, 0], th: 0.7 }))), chainSkin(F, 'head', ch, P)); }
  return t.finish();
}

// ============================================================ picture 1, two versions: the hooded shadow mage
function mage(name, v) {
  const t = new Tailor(name, 'man', [['skin', '#efd2d4', '#a87aa4', SKIN], ['hair', '#231c3c', '#120d24', HAIR('#8a5cff')], ['hood', '#dfe0f6', '#6a62c4'], ['robe', '#2a2148', '#140f28'], ['trim', '#7a4ce0', '#3d1f8c', { gloss: 0.6, glow: '#3a1878' }], ['lace', '#f3f2ff', '#8f8ae0', { gloss: 0.6 }], ['black', '#1f1a30', '#0f0c1c', { gloss: 0.5 }], ['cape', v ? '#3b2f86' : '#5638b8', v ? '#1c1548' : '#2a1868'], ['steel', '#b9a8ff', '#5a40b8', METAL], ['gem', '#e07cff', '#8a2ad8', { gloss: 1, glow: '#8020c0' }]], { head: { scale: 1.06, jaw: 0.80, chin: 0.0120, cheek: 0.91, chinY: 0.006 } }), { F, J, y, A, H } = t;
  const body0 = S(0.04, grow(A.torso, 0.013), mirror(sphere(J.arm, 0.066))); t.put('robe', I(body0, slab(0.94, y.neck + 0.02)), 0.0068, 2200).collar('robe', 0.056, 0.012);
  // glowing seams down the front
  t.put('trim', I(grow(body0, 0.0025), (a, b, c) => max(abs(abs(a) - 0.050 + max(0, b - 1.2) * 0.10) - 0.0042, -c), slab(0.98, y.shoulder)), 0.0044, 700); for (const [x, h, s] of [[0, 1.215, 0.018], [-0.03, 1.03, 0.012], [0.03, 1.03, 0.012]]) { const z = t.front(h, 0.016, x); t.put('gem', at(box([s * 0.62, s * 0.62, 0.006], 0.003), [x, h, z], [0, 0, PI / 4]), 0.003, 160, { lo: [x - 0.04, h - 0.04, z - 0.03], hi: [x + 0.04, h + 0.04, z + 0.03] }); }
  const sl = t.sleeve(0.070, 0.066, 0.058, v ? 1.80 : 1.50, { open: 1 }), pl = t.sleeve(0.070, 0.066, 0.058, v ? 1.80 : 1.50, { wrinkle: false }); t.arm(v ? 'hood' : 'robe', sl, 0.0066, 2200); t.arm('trim', t.band(pl, v ? 0.180 : 0.108, 0.006, 'fore', 0.004), 0.0046, 520); t.arm('lace', t.band(pl, 0.070, 0.022, 'arm', 0.005), 0.0052, 700);
  gloves(F, 'black', { cuff: 'black', flare: 1.1 });
  // embroidered shoulder mantle, on the left only in the first version
  const man = I(cut(S(0.05, grow(A.torso, 0.034), mirror(sphere(add(J.arm, [0.004, 0.006, 0]), 0.084))), S(0.05, grow(A.torso, 0.020), mirror(sphere(J.arm, 0.070)))), (a, b, c) => y.shoulder - 0.055 + 0.018 * abs(sin(Math.atan2(a, c) * 5)) - b, (a, b, c) => b - y.neck - 0.045, v ? () => -9 : (a, b, c) => -a + 0.01); t.put('lace', man, 0.0058, 1900);
  t.belt('black', 1.000, 0.018, 0.020); t.put('gem', at(box([0.016, 0.016, 0.007], 0.004), [0, 1.0, t.front(1.0, 0.022)], [0, 0, PI / 4]), 0.0032, 180, { lo: [-0.05, 0.95, 0.04], hi: [0.05, 1.05, 0.2], skin: F.rigid('hips') });
  trousers(F, 'black', A, { r0: 0.088, r1: 0.072, top: 0.455, end: 0.36, tris: 1500 }); boots(F, { boot: 'black', sole: 'trim', cuff: 'robe' }, { top: 0.42, slim: 1, tris: 1700 });
  const angs = [12, 56, 100, 142, 172]; skirt(F, { y0: 1.005, y1: 0.300, r0: [0.158, 0.126], r1: [0.300, 0.270], angles: [...angs, ...angs.map(a => 360 - a).reverse()], arcs: [[10, 174], [186, 350]], mat: 'robe', trim: 'trim', flute: 0.016 });
  t.cape('cape', 'cape', 'robe', { y1: 0.22, trim: v ? 'lace' : 'trim', wind: 2.0 }); t.heart('steel', 'trim', 'gem', 0.023);
  t.hood('hood', 'lace', { peak: v ? [0, 0.300, -0.030] : [0, 0.318, 0.010], z: 0.098, lean: 0.34, sweep: 0.18, big: 1.04, lining: 'black' });
  reseed(v ? 61 : 59); cap(F, H, 'hair', { lineY: 0.196 }); const L = lockSet(F, H, 'hair'), C = t.chains(); t.fringe(L, C, { hood: 1, side: v ? -0.040 : 0.004, lift: 0.024, locks: [[-4, 58, -0.004, 0.074, 0.040], [14, 56, 0.028, 0.092, 0.044], [-20, 56, -0.034, 0.082, 0.044], [32, 52, 0.056, 0.080, 0.046], [-38, 52, -0.062, 0.074, 0.046], [6, 60, 0.012, 0.106, 0.032]] });
  if (v) for (const s of [1, -1]) { const ch = s > 0 ? C.sideL : C.sideR; L.put(ch, s * 56, 38, [s * 0.082, -0.105, 0.086], 0.042, { lift: 0.022, seg: 11, tip: 2.4 }); L.put(ch, s * 48, 34, [s * 0.070, -0.080, 0.094], 0.040, { lift: 0.022, seg: 10, tip: 2.4 }); } L.done();
  return t.finish();
}
export const umbra = () => mage('umbra', 0), nocturne = () => mage('nocturne', 1);

// ============================================================ picture 6, two versions: the white haired wanderer with rope and scarf
function drifter(name, v) {
  const t = new Tailor(name, 'man', [['skin', '#ffe2d2', '#cc9aa2', SKIN], ['hair', '#eef0f8', '#9aa2c8', HAIR('#ffffff')], ['robe', v ? '#27335a' : '#2c2b38', v ? '#141a36' : '#17151f'], ['inner', v ? '#b9c8ee' : '#5b6480', v ? '#6f7fb8' : '#343a54'], ['scarf', '#a8a4dc', '#5e58a4'], ['rope', v ? '#a02c3c' : '#8a6238', v ? '#561426' : '#4a2f28'], ['black', '#24222c', '#121119', { gloss: 0.4 }], ['skirt', v ? '#1d2a4c' : '#24232f', v ? '#0e1530' : '#121119'], ['gold', '#c79a48', '#73502e', { gloss: 0.4 }], ['steel', '#c8d0e0', '#6c7694', METAL], ['root', '#4a4456', '#2a2636', { kind: 'hair' }]], { head: { scale: 1.06, jaw: 0.80, chin: 0.0120, cheek: 0.91, chinY: 0.006 } }), { F, J, y, A, H } = t;
  t.trunk('inner', 0.006, 0.96, y.shoulder + 0.05, { tris: 900 }).collar('black', 0.030, 0.006);
  // crossed kimono front
  const body0 = S(0.045, grow(A.torso, 0.015), mirror(sphere(J.arm, 0.070))), vee = (a, b, c) => max(abs(a) - max(0, b - (v ? 1.06 : 1.16)) * 0.34, -c + 0.01), top = cut(I(body0, slab(0.955, y.neck + 0.02)), vee, 0.006); t.put('robe', bump(top, (a, b, c) => 0.002 * sin(a * 50 + b * 34)), 0.0068, 2300); if (v) t.put('inner', I(grow(top, 0.0035), grow(vee, 0.016), slab(1.05, y.neck)), 0.005, 600);
  const sl = v ? t.sleeve(0.074, 0.090, 0.128, 1.40, { open: 1 }) : t.sleeve(0.074, 0.074, 0.060, 1.42), pl = v ? t.sleeve(0.074, 0.090, 0.128, 1.40, { wrinkle: false }) : t.sleeve(0.074, 0.074, 0.060, 1.42, { wrinkle: false }); t.arm('robe', sl, 0.0068, 2300); t.arm(v ? 'inner' : 'robe', t.band(pl, 0.082, v ? 0.008 : 0.018, 'fore', 0.005), 0.0052, 600);
  t.arm('black', mirror(I(grow(A.arm, 0.010), (a, b, c) => 0.06 - along(J.elbow, J.fdir)(a, b, c))), 0.0056, 900); gloves(F, 'black', { cuff: 'black' });
  // rope: crossed over the chest, wound around the waist, hanging at the side
  const twist = f => bump(f, (a, b, c) => 0.0022 * sin((Math.atan2(a, c) * 0.14 + b) * 330)), over = grow(A.torso, 0.024), line = (k, x0) => (a, b, c) => abs((a - x0) * 0.70 - (b - 1.24) * k * 0.62) - 0.0085, ropes = [];
  if (!v) { t.put('rope', twist(I(grow(body0, 0.010), line(1, 0), slab(1.03, 1.44))), 0.0050, 1100); t.put('rope', twist(I(grow(body0, 0.0115), line(-1, 0), slab(1.03, 1.44))), 0.0050, 1100); }
  for (const [h, k] of v ? [[1.035, 0.03], [1.012, -0.05], [0.990, 0.05]] : [[1.050, 0.04], [1.026, -0.05], [1.000, 0.07], [0.972, -0.04]]) t.put('rope', twist(I(cut(grow(A.torso, 0.034), grow(A.torso, 0.012)), (a, b, c) => abs(b - h + a * k) - 0.0098)), 0.0052, 900, { skin: p => F.torso(p) });
  for (const [n, x, l] of [['knotA', 0.055, 0.30], ['knotB', 0.085, 0.22], ...(v ? [] : [['knotC', -0.07, 0.26]])]) { const P = [0, 0.33, 0.66, 1].map(q => [x + 0.02 * q, 1.0 - l * q, 0.150 + 0.035 * q]), ch = F.chain(n, 'hips', P, { kind: 'ribbon' }), pts = U(...[0, 1, 2].map(i => cone(P[i], P[i + 1], 0.0085, 0.0085))); F.solid('rope', S(0.01, bump(pts, (a, b, c) => 0.002 * sin(b * 330 + a * 200)), ell(P[3], [0.013, 0.024, 0.013])), [x - 0.05, 0.62, 0.10], [x + 0.08, 1.03, 0.24], 0.0050, 700, chainSkin(F, 'hips', ch, P)); }
  // long pleated skirt
  const angs = [10, 50, 95, 140, 172], both = [...angs, ...angs.map(a => 360 - a).reverse()], flute = 0.020; if (v) skirt(F, { name: 'in', y0: 0.985, y1: 0.200, r0: [0.140, 0.112], r1: [0.232, 0.232], angles: [0, 60, 120, 180, 240, 300, 360], arcs: [[0, 360]], bones: 3, mat: 'inner', flute: 0.014 });
  skirt(F, { y0: 1.000, y1: 0.170, r0: [0.156, 0.128], r1: [0.322, 0.300], angles: v ? [24, 60, 100, 142, 172, 188, 218, 260, 300, 336] : both, arcs: v ? [[22, 174], [186, 338]] : [[8, 176], [184, 352]], mat: 'skirt', trim: 'black', flute });
  trousers(F, 'black', A, { r0: 0.086, r1: 0.070, top: 0.44, end: 0.34, tris: 1300 }); boots(F, { boot: 'black', sole: 'rope', cuff: 'skirt' }, { top: 0.36, slim: 1, cuffH: 0.014, tris: 1700 });
  if (v) { // brocade cape over both shoulders with red tassels
    const cp = I(cut(S(0.05, grow(A.torso, 0.036), mirror(sphere(add(J.arm, [0.004, 0.006, 0]), 0.088))), S(0.05, grow(A.torso, 0.022), mirror(sphere(J.arm, 0.074)))), (a, b, c) => y.shoulder - 0.035 - b, (a, b, c) => b - y.neck - 0.045, (a, b, c) => c - 0.055 + abs(a) * -0.25); t.put('gold', cp, 0.0058, 1700);
    for (const s of [1, -1]) { const p0 = add(J.arm, [0.055, -0.01, 0.045]), P = [0, 0.4, 1].map(q => [s * (p0[0] + 0.02 * q), p0[1] - 0.17 * q, p0[2] + 0.02]), ch = F.chain('tas' + (s > 0 ? 'L' : 'R'), 'clav' + (s > 0 ? 'L' : 'R'), P, { kind: 'ribbon' }); F.solid('rope', S(0.008, cone(P[0], P[1], 0.0055, 0.0055), cone(P[1], P[2], 0.010, 0.017), sphere(P[1], 0.013)), add(P[2], [-0.06, -0.03, -0.05]), add(P[0], [0.06, 0.03, 0.05]), 0.0044, 480, chainSkin(F, 'clav' + (s > 0 ? 'L' : 'R'), ch, P)); } }
  // scarf with long flying ends
  t.folds('scarf', [[0.078, 0.032, 0.014, 0.20, 0.06], [0.092, 0.032, -0.022, 0.26, -0.10, 0.0]]);
  const far = v ? 0.95 : 0.80; ribbon(F, 'scarfA', 'chest', 'scarf', [0, 0.18, 0.36, 0.55, 0.76, 1].map((q, i) => [0.050 + 0.06 * q, 1.440 - 0.76 * q, -0.112 - 0.075 * Math.sqrt(q)]), 0.150, { across: [0.95, 0, -0.30], nu: 4 }); ribbon(F, 'scarfB', 'chest', 'scarf', [0, 0.22, 0.46, 0.72, 1].map(q => [-0.020 - 0.04 * q, 1.440 - 0.60 * q * far, -0.116 - 0.080 * Math.sqrt(q)]), 0.120, { across: [0.96, 0, 0.28], nu: 4 });
  t.heart('steel', 'rope', null, 0.026);
  // short white hair with dark roots at the crown
  reseed(v ? 71 : 67); cap(F, H, 'root', { lineY: 0.200 }); const L = lockSet(F, H, 'hair'), C = t.chains(); t.fringe(L, C, { side: 0.030, lift: 0.036, locks: [[-4, 60, -0.006, 0.080, 0.042], [16, 58, 0.030, 0.098, 0.046], [-22, 58, -0.040, 0.092, 0.046], [36, 54, 0.066, 0.092, 0.048], [-42, 54, -0.074, 0.088, 0.048], [6, 64, 0.016, 0.120, 0.034], [-14, 64, -0.022, 0.112, 0.034], [28, 60, 0.050, 0.112, 0.036]] });
  for (const [el, n, up, out] of [[64, 7, -0.050, 0.095], [44, 9, -0.080, 0.070], [22, 9, -0.082, 0.046], [2, 9, -0.076, 0.030]]) for (let i = 0; i < n; i++) { const az = 70 + (220 / (n - 1)) * i + (rnd() - 0.5) * 12, s = scalp(H, az, el), q = sub(s.p, H.h(0, 0, 0)).map(u => u / H.k), l = 0.85 + rnd() * 0.45; L.put(el > 30 ? C.top : C.nape, az, el, [q[0] + s.n[0] * out * l, q[1] + up * l + (v ? rnd() * 0.02 : 0), q[2] + s.n[2] * out * l], 0.066 * (0.9 + rnd() * 0.3), { lift: 0.020, tip: 1.6, mid: 0.36 }); }
  for (const [az, x, z] of [[40, 0.085, 0.050], [-46, -0.088, 0.044], [8, 0.030, 0.088], [-14, -0.036, 0.086]]) L.put(C.top, az, 80, [x, 0.196, z], 0.050, { lift: 0.026, tip: 1.6}); L.done();
  return t.finish();
}
export const drift = () => drifter('drift', 0), gale = () => drifter('gale', 1);

// ============================================================ picture 7, two versions: the scarred captain in steel and fur
function captain(name, v) {
  const t = new Tailor(name, 'giant', [['skin', '#e6b697', '#9a6262', SKIN], ['hair', v ? '#6e2a34' : '#6a2c26', v ? '#35141f' : '#32141a', HAIR('#d07058')], ['steel', v ? '#7f8ea8' : '#8b93a4', v ? '#2c3850' : '#383c4c', METAL], ['rim', '#b9c2d2', '#5c6680', METAL], ['leather', '#4a3028', '#251820', SHEEN], ['cloth', v ? '#6a2630' : '#3a2e2c', v ? '#34121e' : '#1e161a'], ['wrap', '#d2c2ac', '#85736f'], ['fur', v ? '#7f8aa0' : '#6c5a50', v ? '#363e58' : '#33262c'], ['cape', v ? '#3a4258' : '#3b2a26', v ? '#1c2136' : '#1d1418'], ['pants', v ? '#4c4238' : '#332a2a', v ? '#27201f' : '#1a1418'], ['gem', '#a8d0f0', '#4a78b0', { gloss: 1, glow: '#102840' }]], { head: { jaw: 0.96, chin: 0.0175, chinY: 0.004, nose: 0.006 } }), { F, J, y, A, H } = t;
  t.trunk('cloth', 0.006, 0.96, y.shoulder + 0.05, { tris: 900 }); if (!v) { t.put('steel', I(at(cut(cyl(0.092, 0.046, 0.006), cyl(0.078, 0.06)), [0, y.neck + 0.022, -0.010], [0.12, 0, 0])), 0.0054, 800, { skin: p => F.torso(p) }); t.put('rim', at(torus(0.088, 0.007), [0, y.neck + 0.066, -0.013], [0.12, 0, 0]), 0.0045, 420, { skin: p => F.torso(p) }); }
  // breastplate: chest, two belly plates, a centre ridge and rims
  const ridge = f => bump(f, (a, b, c) => c > 0 ? -0.012 * max(0, 1 - abs(a) / 0.10) * sst(1.02, 1.25, b) : 0), arms = mirror((a, b, c) => 0.096 - len(sub([a, b, c], add(J.arm, [0.03, 0, 0])))), neckHole = (a, b, c) => 0.092 - Math.hypot(a * 0.9, b - y.neck - 0.005, (c - 0.12) * 0.5);
  const p0 = ridge(grow(A.torso, 0.030)), low = 1.20, chest = I(p0, slab(low - 0.03, y.neck - 0.005), arms, neckHole, (a, b, c) => low - 0.03 * (1 - abs(a) / 0.16) - b); t.put('steel', chest, 0.0068, 2900);
  t.put('rim', I(grow(p0, 0.004), arms, slab(1.1, y.neck), (a, b, c) => abs(b - low + 0.022 * (1 - abs(a) / 0.16) - 0.004) - 0.0055), 0.0050, 800); for (const [h, g] of [[1.150, 0.024], [1.090, 0.021]]) { t.put('steel', I(grow(A.torso, g), (a, b, c) => abs(b - h + 0.022 * (1 - abs(a) / 0.15)) - 0.036), 0.0066, 1300); t.put('rim', I(grow(A.torso, g + 0.004), (a, b, c) => abs(b - h + 0.022 * (1 - abs(a) / 0.15) + 0.033) - 0.0045), 0.0050, 600); }
  for (const s of [1, -1]) t.put('rim', at(sphere([0, 0, 0], 0.008), [s * 0.115, 1.225, t.front(1.225, 0.032, 0.115)]), 0.0035, 110, { lo: [s * 0.115 - 0.03, 1.19, 0.0], hi: [s * 0.115 + 0.03, 1.26, 0.25], skin: F.rigid('chest') });
  if (!v) { const n = norm([0.72, 0.69, 0]); t.put('leather', I(grow(p0, 0.009), (a, b, c) => abs((a - 0.02) * n[0] + (b - 1.32) * -n[1] * -0.75) - 0.017, slab(1.10, 1.50), (a, b, c) => -c), 0.006, 700); }
  // arms: left pauldron plates (first) or red sleeve with bracer (second), wraps, leather gauntlet
  const fore = (a0, a1, g) => mirror(I(grow(A.arm, g), (a, b, c) => { const q = along(J.elbow, J.fdir)(a, b, c); return max(a0 - q, q - a1); })), up = (a0, a1, g) => mirror(I(grow(A.arm, g), (a, b, c) => { const q = along(J.arm, J.dir)(a, b, c); return max(a0 - q, q - a1); })), left = f => I(mirror(f), (a, b, c) => -a), right = f => I(mirror(f), (a, b, c) => a), wound = f => bump(f, (a, b, c) => 0.0032 * sin((abs(a) - b) * 125 + c * 26));
  const onArm = p => { const s = p[0] > 0 ? 'L' : 'R'; return new Map([[F.byName['arm' + s], 0.6], [F.byName['clav' + s], 0.4]]); };
  if (v) { t.arm('cloth', t.sleeve(0.092, 0.080, 0.064, 1.12), 0.0070, 1800); t.arm('leather', up(0.165, 0.200, 0.022), 0.0060, 700); t.arm('rim', mirror(at(sphere([0, 0, 0], 0.018), add(add(J.arm, J.dir, 0.18), [0.055, 0.055, 0.02]))), 0.0045, 260); }
  else { t.arm('skin', right(A.arm), 0.0070, 1200); t.arm('skin', left(A.arm), 0.0070, 1200); const lame = (q, r, k) => { const c = add(add(J.arm, J.dir, q), [0.010, 0.014, 0]); return I(cut(ell(c, [r, r * 0.92, r * 1.06]), ell(add(c, [-0.012, -0.014, 0]), [r - 0.005, r * 0.9 - 0.005, r])), (a, b, z) => -(dot(sub([a, b, z], c), norm([0.62, 0.78, 0])) - k)); }; const bx = { lo: [0.08, 1.10, -0.18], hi: [0.48, 1.64, 0.18], skin: onArm }; t.put('steel', U(lame(0.150, 0.110, 0.022), lame(0.095, 0.120, 0.026), lame(0.035, 0.130, 0.034)), 0.0056, 2300, bx); t.put('rim', U(...[[0.150, 0.110, 0.022], [0.095, 0.120, 0.026], [0.035, 0.130, 0.034]].map(([q, r, k]) => { const c = add(add(J.arm, J.dir, q), [0.010, 0.014, 0]); return I(grow(lame(q, r, k), 0.003), (a, b, z) => abs(dot(sub([a, b, z], c), norm([0.62, 0.78, 0])) - k - 0.005) - 0.005); })), 0.0046, 1200, bx); t.arm('wrap', left(wound(up(0.19, 0.27, 0.010))), 0.0058, 700); t.arm('leather', left(up(0.232, 0.252, 0.017)), 0.0056, 500); t.arm('wrap', right(wound(fore(0.05, 0.24, 0.011))), 0.0058, 900); }
  t.arm(v ? 'wrap' : 'leather', left(wound(fore(0.03, 0.235, 0.014))), 0.0060, 1100); if (v) t.arm('leather', right(fore(0.0, 0.235, 0.018)), 0.0060, 1000);
  gloves(F, 'leather', { fat: 1.03, tris: 2400 });
  t.belt('leather', 1.030, 0.026, 0.040, 'rim'); if (v) { t.put('cloth', bump(I(grow(A.torso, 0.036), slab(1.045, 1.085)), (a, b, c) => 0.004 * sin(b * 260 + a * 30)), 0.006, 800); t.put('leather', I(grow(A.torso, 0.044), (a, b, c) => abs(b - 0.990 + a * 0.18) - 0.018), 0.006, 700, { skin: F.rigid('hips') }); for (const h of [1.030, 0.985]) t.put('gem', at(ell([0, 0, 0], [0.022, 0.022, 0.012]), [0, h, t.front(h, 0.048)]), 0.0038, 240, { lo: [-0.05, h - 0.04, 0.05], hi: [0.05, h + 0.04, 0.26], skin: F.rigid('hips') }); }
  trousers(F, 'pants', A, { k: 1.16, r0: 0.098, r1: 0.082, top: 0.460, end: 0.370, bulge: 0.088, tris: 1800 }); boots(F, { boot: 'leather', sole: 'pants', cuff: 'fur', guard: 'steel' }, { k: 1.24, top: 0.420, r0: 0.066, r1: 0.050, cuffR: 0.080, cuffH: 0.026, fur: 1, tris: 1800 });
  skirt(F, { y0: 1.015, y1: v ? 0.60 : 0.36, r0: [0.186, 0.150], r1: v ? [0.262, 0.232] : [0.310, 0.280], angles: [18, 60, 105, 165, 195, 255, 300, 342], arcs: [[16, 176], [184, 344]], bones: 3, mat: 'pants', trim: 'leather', flute: 0.016 });
  t.cape('cape', 'cape', 'pants', { az0: 104, az1: 256, y0: y.shoulder + 0.05, y1: 0.20, rx: [0.215, 0.44], rz: [0.150, 0.38], hem: a => 1 - 0.10 * abs(((a / 17) % 1) * 2 - 1) - 0.04 * sin(a), wind: 1.7 });
  // fur mantle: rows of thick tufts around the shoulders, open at the front
  reseed(v ? 83 : 79); const tufts = [], cY = y.shoulder; for (const [r, n, h, down, w] of [[0.118, 24, 0.080, 0.050, 0.080], [0.160, 30, 0.052, 0.075, 0.092], [0.200, 32, 0.010, 0.095, 0.098]]) for (let i = 0; i < n; i++) { const az = 40 + 280 * (i + 0.5) / n + (rnd() - 0.5) * 7, a = az * RAD, sx = 1.10, sz = 0.80, wide = 1 + 0.10 * sin(a) ** 2; if (!v && az > 60 && az < 112 && r > 0.15) continue; const p = [sin(a) * r * sx * wide, cY + h - 0.03 * sin(a) ** 2, cos(a) * r * sz - 0.012], o = [sin(a), 0, cos(a)], q = [p[0] + o[0] * 0.090 + (rnd() - 0.5) * 0.04, p[1] - down * 1.35 * (0.8 + rnd() * 0.5), p[2] + o[2] * 0.085 + (rnd() - 0.5) * 0.02]; tufts.push(lock({ a: p, b: add(mix(p, q, 0.5), [o[0] * 0.045, 0.042, o[2] * 0.045]), c: q, w: w * 1.18 * (0.8 + rnd() * 0.4), th: 0.50, center: [0, cY - 0.06, 0], seg: 5, tip: 1.3 })); }
  const furSkin = p => { const m = F.torso(p), s = p[0] > 0 ? 'clavL' : 'clavR', w = sst(0.08, 0.24, abs(p[0])) * 0.65; for (const [b, q] of m) m.set(b, q * (1 - w)); m.set(F.byName[s], w); return m; }; F.raw('fur', join(tufts), furSkin);
  t.put('fur', I(at(torus(0.168, 0.044, 1.10, 0.80), [0, cY + 0.030, -0.012]), (a, b, c) => c - 0.075 - abs(a) * 0.35), 0.0075, 1100, { lo: [-0.30, cY - 0.05, -0.22], hi: [0.30, cY + 0.12, 0.2], skin: furSkin });
  t.heart('rim', 'leather', null, 0.046, 'hex');
  // dark red hair, parted, down to the neck
  cap(F, H, 'hair', { lineY: 0.200, lean: 0.38, low: 0.03 }); const L = lockSet(F, H, 'hair'), C = t.chains(), m = v ? -1 : 1;
  for (const [az, el, x, yy, z, w, lift] of [[m * 10, 58, m * 0.050, 0.128, 0.118, 0.046, 0.052], [m * 24, 56, m * 0.082, 0.096, 0.100, 0.052, 0.048], [m * 42, 50, m * 0.100, 0.060, 0.078, 0.052, 0.040], [-m * 8, 58, -m * 0.036, 0.118, 0.122, 0.042, 0.050], [-m * 22, 56, -m * 0.074, 0.092, 0.104, 0.052, 0.046], [-m * 40, 50, -m * 0.098, 0.056, 0.080, 0.052, 0.040], [-m * 2, 62, -m * 0.012, 0.090, 0.128, 0.024, 0.050]]) L.put(C.bang, az, el, [x, yy, z], w, { lift, seg: 9 });
  for (const s of [1, -1]) { L.put(s > 0 ? C.sideL : C.sideR, s * 72, 34, [s * 0.106, 0.010, 0.040], 0.052, { lift: 0.030, seg: 9 }); L.put(s > 0 ? C.sideL : C.sideR, s * 90, 28, [s * 0.110, -0.012, -0.010], 0.054, { lift: 0.030, seg: 9 }); }
  for (const [el, n, out, end] of [[60, 7, 0.030, 0.10], [38, 9, 0.034, 0.02], [14, 9, 0.030, -0.040], [-6, 7, 0.024, -0.056]]) for (let i = 0; i < n; i++) { const az = 80 + (200 / (n - 1)) * i + (rnd() - 0.5) * 10, s = scalp(H, az, el), q = sub(s.p, H.h(0, 0, 0)).map(u => u / H.k), l = 0.8 + rnd() * 0.5; L.put(el > 30 ? C.top : C.nape, az, el, [q[0] * 1.02 + s.n[0] * out * l, end + (rnd() - 0.5) * 0.03, q[2] * 1.02 + s.n[2] * out * l], 0.060 * (0.9 + rnd() * 0.3), { lift: 0.030, tip: 1.5, seg: 9 }); }
  L.done(); return t.finish();
}
export const warden = () => captain('warden', 0), marshal = () => captain('marshal', 1);
