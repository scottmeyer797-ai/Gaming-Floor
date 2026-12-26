// A second style for every move, inspired by how anime fights are timed: gather into a clear shape, hold it, cross the middle in three or four frames,
// then freeze in a long, low end shape before letting go. A fighter with style 'anime' also gets its own timing and reach from FLAIR in src/game/rules.js.
// The clips studied for timing and body shape are listed in moves/clips.js. Nothing here is traced from them.
import { STANCE, blend, clamp, cross, dot, idle as plainIdle, lerp, norm, pose, spin, ss, styleOf } from './poses.js';
const { sin, cos, PI, min, max, abs, exp, pow } = Math, D = PI / 180;
const mixv = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), flip = v => [-v[0], v[1], -v[2]];
// a shape drawn for a cut that travels from the fighter's right to the left; the mirror gives the other side
const mirror = K => ({ ...K, hip: [-K.hip[0], K.hip[1], K.hip[2]], hipR: flip(K.hipR), chestR: flip(K.chestR) });
const mix = (A, B, k) => ({ hip: mixv(A.hip, B.hip, k), hipR: mixv(A.hipR, B.hipR, k), chestR: mixv(A.chestR, B.chestR, k) });

// dip: how steeply the arc falls. g0, b0 / g1, b1: where hands and blade wait, and where they end up (degrees round the arc, 0 = on the target).
// r0, r1: how far out the hands are there. free: the left hand lets go after the hit. C, H, F: body when gathered, at the hit, and at the end. front, back: where the feet end up.
const CUT = {
  diag:  { dip: 0.85, g0: -88, b0: -196, g1: 86, b1: 178, r0: 0.34, r1: 0.40, front: 0.60, back: -0.46, C: { hip: [-0.05, -0.15, -0.12], hipR: [-0.95, 0.06, 0.04], chestR: [-1.42, 0.16, 0.14] }, H: { hip: [0, -0.18, 0.16], hipR: [0.05, 0.14, 0], chestR: [0.20, 0.34, -0.08] }, F: { hip: [0.03, -0.29, 0.24], hipR: [0.62, 0.24, -0.06], chestR: [1.12, 0.56, -0.22] } },
  flat:  { dip: 0.02, g0: -84, b0: -176, g1: 98, b1: 142, r0: 0.28, r1: 0.52, free: 1, front: 0.74, back: -0.52, C: { hip: [-0.03, -0.27, -0.08], hipR: [-0.70, 0.20, 0], chestR: [-1.10, 0.58, 0] }, H: { hip: [0, -0.31, 0.22], hipR: [0.10, 0.16, 0], chestR: [0.25, 0.34, 0] }, F: { hip: [0.02, -0.36, 0.30], hipR: [0.45, 0.12, 0], chestR: [0.85, 0.22, 0.10] } },
  rise:  { dip: -1.12, g0: -78, b0: -168, g1: 76, b1: 112, r0: 0.44, r1: 0.52, front: 0.46, back: -0.36, C: { hip: [-0.05, -0.36, -0.06], hipR: [-0.55, 0.36, 0], chestR: [-0.85, 0.92, 0.12] }, H: { hip: [0, -0.22, 0.16], hipR: [0, 0.10, 0], chestR: [0.10, 0.22, 0] }, F: { hip: [0.02, 0.01, 0.20], hipR: [0.30, -0.14, 0], chestR: [0.55, -0.36, 0.12] } },
  over:  { dip: 1.50, side: 0.10, g0: -116, b0: -222, g1: 60, b1: 78, r0: 0.46, r1: 0.46, front: 0.56, back: -0.40, C: { hip: [0, 0.00, -0.07], hipR: [-0.12, -0.20, 0], chestR: [-0.12, -0.42, 0] }, H: { hip: [0, -0.18, 0.16], hipR: [0, 0.16, 0], chestR: [0, 0.34, 0] }, F: { hip: [0, -0.38, 0.20], hipR: [0, 0.34, 0], chestR: [0, 0.82, 0] } },
  sweep: { dip: 0.20, g0: -80, b0: -150, g1: 92, b1: 120, r0: 0.34, r1: 0.50, free: 1, front: 0.56, back: -0.50, C: { hip: [-0.04, -0.20, -0.08], hipR: [-0.70, 0.05, 0], chestR: [-1.10, 0.10, 0.10] }, H: { hip: [0, -0.43, 0.10], hipR: [0, 0.18, 0], chestR: [0.20, 0.50, 0] }, F: { hip: [0.02, -0.50, 0.12], hipR: [0.50, 0.10, 0], chestR: [0.95, 0.30, 0.12] } },
  spin:  { dip: 0.12, g0: -92, b0: -150, g1: 96, b1: 112, r0: 0.40, r1: 0.54, free: 1, front: 0.50, back: -0.42, C: { hip: [0, -0.10, 0], hipR: [-0.55, 0.05, 0], chestR: [-0.95, 0.06, 0.12] }, H: { hip: [0, -0.16, 0.14], hipR: [0.10, 0.08, 0], chestR: [0.30, 0.18, 0] }, F: { hip: [0.02, -0.24, 0.16], hipR: [0.60, 0.04, 0], chestR: [1.10, 0.06, 0.16] } },
  leap:  { dip: 1.42, side: 0.16, g0: -122, b0: -214, g1: 62, b1: 84, r0: 0.44, r1: 0.44, front: 0.42, back: -0.36, C: { hip: [0, 0, 0], hipR: [-0.10, 0.06, 0], chestR: [-0.18, -0.36, 0] }, H: { hip: [0, -0.10, 0.12], hipR: [0, 0.22, 0], chestR: [0, 0.52, 0] }, F: { hip: [0, -0.52, 0.08], hipR: [0, 0.36, 0], chestR: [0, 0.88, 0] } },
};
// later cuts of a chain: the feet stay dug in wide and only the body whips from one side to the other
const WHIP = {
  1: { ...CUT.rise, dip: -0.62, g0: -86, b0: -176, g1: 88, b1: 150, r1: 0.42, C: { hip: [-0.06, -0.24, 0.10], hipR: [-0.60, 0.16, 0], chestR: [-1.20, 0.46, 0.16] }, H: { hip: [0, -0.22, 0.14], hipR: [0, 0.10, 0], chestR: [0.15, 0.24, 0] }, F: { hip: [0.06, -0.17, 0.18], hipR: [0.55, 0, 0], chestR: [1.15, -0.10, -0.14] } },
  2: { ...CUT.diag, dip: 1.05, C: { hip: [-0.06, -0.12, 0.02], hipR: [-0.65, -0.06, 0], chestR: [-1.25, -0.16, 0.20] } },
};
const SIDE = { left: 1, back: 1, lthigh: 1, head: 1, right: -1, rthigh: -1 };

export function strike(f, t, mv, tg, G, mem) {
  const a = f.act, T = a.t, W = a.wind, R = max(0.05, a.dur - W), y = clamp((T - W) / R, 0, 1), st = STANCE[f.weaponId], heavy = f.weaponId === 'great', one = f.weaponId === 'thin';
  const S = min(W * 0.36, heavy ? 0.115 : one ? 0.066 : 0.080), c = [0, 0.05, 0.04], rel = tg.map((v, i) => v - c[i]), dist = Math.hypot(...rel), u = norm(rel), bl = f.weapon.blade * 0.66 + 0.06, stopped = a.result === 'block' || a.result === 'perfect';
  const X = { f, t, a, T, W, S, y, c, u, st, heavy, one, stopped, ext: clamp(dist - bl - clamp((dist - bl - 0.46) * 0.9, 0, 0.36) * 0.8, 0.24, 0.55), tail: () => idle(f, t, mv, G, mem) }; return a.spot === 'heart' ? thrust(X) : swing(X);
}

function swing({ f, a, t, T, W, S, y, c, u, st, heavy, one, stopped, ext, tail }) {
  const chain = a.chain ??= f.chain || 0, id = CUT[a.cut] ? a.cut : 'diag', whip = chain > 0 && id !== 'leap' && id !== 'spin', K = whip ? WHIP[chain % 2 ? 1 : 2] : CUT[id], s0 = SIDE[a.spot] || 1, side = s0 * (K.side ?? 1), sh = k => (s0 < 0 ? mirror(k) : k), C = sh(K.C), H = sh(K.H), F = sh(K.F);
  const n0 = norm([sin(K.dip), side * cos(K.dip), 0]), n = norm(n0.map((v, i) => v - u[i] * dot(n0, u))), after = T - W, go = clamp((T - W + S) / S, 0, 1), pre = clamp(T / (W - S), 0, 1);
  // wait, creeping a little further back; whip through; then slow to a near stop
  const arc = (from, to, p) => (x => { if (x < W - S) return from * (0.95 + 0.07 * x / (W - S)); if (x < W) return from * 1.02 * (1 - pow((x - W + S) / S, p)); const v = -from * 1.02 * p / S; return to * (1 - exp(-(x - W) * v / to)); });
  const ga = arc(K.g0 * D, K.g1 * D, 1.5), ba = arc(K.b0 * D, K.b1 * D, 2.0); let g = ga(T), b = ba(T), fin = after > 0 ? 1 - exp(-after / 0.05) : 0, B = after > 0 ? mix(H, F, fin) : T < W - S ? C : mix(C, H, pow(go, 1.3)), rad = after > 0 ? lerp(ext, K.r1, fin) : lerp(K.r0, ext, go);
  if (stopped && after > 0) { const r = exp(-y * 3.2) * sin(min(1, y * 8) * PI / 2); g = -34 * r * D; b = -64 * r * D; rad = lerp(ext, 0.33, min(1, y * 4)); B = mix(H, C, 0.45 * r); fin = 0; }
  const tremble = T < W - S ? 0.006 * pre * sin(t * 70) : 0, drift = fin * ss(0.1, 0.7, y), gd = spin(u, n, g + 0.05 * drift), bd = spin(u, n, b + 0.09 * drift);
  const P = pose(st, { hip: [...B.hip], hipR: [...B.hipR], chestR: [...B.chestR], g: c.map((v, i) => v + gd[i] * rad), b: bd, e: cross(n, bd), look: 1, two: one ? 0 : K.free ? 1 - ss(0.2, 0.8, fin) : 1, l: K.free ? mixv([0.20, -0.20, 0.20], [s0 > 0 ? 0.36 : 0.40, 0.02, -0.34], fin) : [0.36, -0.06, -0.24], poleL: [0.3, 0, -0.4] });
  P.hip[1] -= 0.05 * pre * (1 - go) + 0.02 * drift; P.chestR[0] -= s0 * 0.10 * pre * (1 - go); P.g[1] += tremble; P.g[0] += tremble; P.quick = 0.5;
  const lead = one || s0 > 0 ? 1 : 0, reach = K.front - (one ? 0.06 : 0), front = lead ? [-0.11, 0, reach, -0.02, 0, 0] : [0.11, 0, reach, 0.05, 0, 0], back = lead ? [0.17, 0, K.back, 0.85, 0, 0] : [-0.17, 0, K.back, -0.85, 0, 0], dug = () => { P.fl = [0.17, 0, 0.36, 0.25, 0, 0.1]; P.fr = [-0.19, 0, -0.38, -0.80, 0, 0.1]; };
  if (whip) dug();
  else if (id !== 'spin' && id !== 'leap' || T >= W) { if (T > W - S - 0.13) { P[lead ? 'fr' : 'fl'] = front; P[lead ? 'fl' : 'fr'] = back; } P.step = [[lead, max(0, W - S - 0.10), W - 0.01, T, 1], [1 - lead, W + 0.005, W + 0.13, T, 0.5]];
    if (id === 'over' && T < W - S) { const k = ss(0.1, 0.6, pre); P[lead ? 'fr' : 'fl'] = [lead ? -0.10 : 0.10, 0.44 * k, 0.24, 0, 0.35 * k, 0]; P.step = null; }                    // front knee drawn up before it stamps down
    if (a.through) { P.fm = 1; P.fr = [-0.12, 0, lead ? reach : K.back, 0, 0.1, 0]; P.fl = [0.12, 0, lead ? K.back : reach, 0, 0.1, 0]; }
  }
  if (id === 'rise' && !whip && T >= W) { const h = sin(PI * clamp((T - W) / 0.36, 0, 1)); if (h > 0) { P.hip[1] += 0.62 * h; P.fm = 1; P.fl = [0.12, 0.66 * h, lerp(back[2], 0.05, h), 0.2, 0.9 * h, 0]; P.fr = [-0.12, 0.92 * h, lerp(reach, 0.22, h), -0.1, 0.5 * h, 0]; } }       // the cut lifts the whole body off the ground
  if (id === 'sweep' && T < W) { const x = clamp((T - 0.35 * W) / (0.65 * W), 0, 1); P.turn = s0 * 2 * PI * pow(x, 1.6); P.hip[1] -= 0.26 * ss(0, 0.4, x) * (1 - go); P.fm = x > 0.02 ? 1 : 0; if (P.fm) { P.fl = [0.16, 0, lerp(0.10, lead ? K.back : reach, x), 0.2, 0, 0.3]; P.fr = [-0.18, 0.04 * sin(PI * x), lerp(-0.20, lead ? reach : K.back, x), -0.3, 0, 0.3]; } }
  if (id === 'spin' && !whip && T < W) {                     // off the ground and round twice, coat and sword flung wide
    const x = clamp((T - 0.05 * W) / (0.95 * W), 0, 1), h = sin(PI * x); P.turn = s0 * 4 * PI * pow(x, 1.5) * (1.4 - 0.4 * x); P.fm = x > 0.03 ? 1 : 0; const air = pow(h, 0.7); P.hip[1] += 0.62 * air; P.chestR[2] -= s0 * 0.16 * h; P.two = 1 - ss(0.05, 0.3, x) * (1 - ss(0.80, 1, x)); P.l = [0.44, 0.02, 0.02];
    P.fl = [0.08, (lead ? 0.58 : 0.80) * air, lerp(0.10, lead ? K.back : reach, ss(0.55, 1, x)), 0.2, 0.45 * h, 0]; P.fr = [-0.09, (lead ? 0.86 : 0.60) * air, lerp(-0.18, lead ? reach : K.back, ss(0.55, 1, x)), -0.2, 0.5 * h, 0];
  }
  if (id === 'leap') {
    if (T < W) { const x = clamp((T - 0.06 * W) / (0.94 * W), 0, 1), h = pow(sin(PI * pow(x, 0.8)), 0.7), tuck = h * (1 - ss(0.80, 1, x)); P.fm = 1; P.tumble = 2 * PI * ss(0.10, 0.80, x); P.pivot = 0.75 + 1.25 * h; P.hip[1] += 1.25 * h - 0.18 * (1 - ss(0, 0.12, x)); P.hipR[1] -= 0.25 * tuck; P.fl = [0.13, 1.45 * h, lerp(0.10, reach, ss(0.7, 1, x)), 0.1, 0.9 * tuck, 0.15]; P.fr = [-0.13, 1.33 * h, lerp(-0.22, K.back, ss(0.7, 1, x)), -0.1, 1.2 * tuck, 0.15]; }
    else { P.fl = [0.18, 0, 0.30, 0.35, 0, 0.3]; P.fr = [-0.18, 0, -0.30, -0.5, 0.35, 0.3]; P.step = null; }
  }
  return y > 0.72 ? blend(P, tail(), ss(0.72, 1, y)) : P;
}

function thrust({ f, t, T, W, S, y, u, c, ext, st, one, stopped, tail }) {   // blade level by the ear, free hand laid along it; then everything unwinds into one long line
  const s = S * 1.05, pre = clamp(T / (W - s), 0, 1), go = T < W - s ? 0 : T < W ? pow((T - W + s) / s, 1.6) : 1, fin = T > W ? 1 - exp(-(T - W) / 0.05) : 0, rec = stopped && T >= W ? exp(-y * 3) * sin(min(1, y * 6) * PI / 2) : 0, k = clamp(go - 0.7 * rec, 0, 1);
  const hit = c.map((v, i) => v + u[i] * (ext + 0.05 + 0.09 * fin * (stopped ? 0 : 1))), back = [-0.27, 0.10, -0.12 - 0.05 * pre], shake = 0.005 * pre * (1 - go) * sin(t * 64);
  const P = pose(st, { g: mixv(back, hit, k), b: norm([lerp(0.14, u[0], k), lerp(0.0, u[1], k), lerp(1, u[2], k)]), e: [lerp(0.9, 0.2, k), lerp(0.4, 1, k), 0], two: 0, look: 1, quick: 0.5,
    hip: mixv([-0.03, -0.27 - 0.05 * pre, -0.17], [0, -0.34, 0.30 + 0.05 * fin], k), hipR: mixv([-1.00, 0.08, 0], [0.62, 0.14, 0], k), chestR: mixv([-1.30, 0.12, 0.05], [1.18, 0.30, -0.06], k), l: mixv([0.10, 0.04 + shake, 0.44], [0.34, -0.02, -0.44], k), poleL: [0.3, 0.2, -0.2], poleR: [-0.4, 0.6, 0] });
  P.fl = [0.12, 0, 0.36, 0.05, 0, 0]; P.fr = [-0.15, 0, -0.40, -0.95, 0, 0.1]; if (T > W - s - 0.12) { P.fr = [-0.07, 0, 0.72, 0, 0, 0]; P.fl = [0.13, 0, -0.52, 0.55, 0, 0]; }
  if (rec) P.b = norm([P.b[0] + 0.6 * rec, P.b[1] + 0.9 * rec, P.b[2]]); P.step = [[1, max(0, W - s - 0.10), W - 0.008, T, 1], [0, W + 0.005, W + 0.12, T, 0.5]]; return y > 0.72 ? blend(P, tail(), ss(0.72, 1, y)) : P;
}

// ---- standing and travelling
export function idle(f, t, mv, G, mem = {}) {
  const base = plainIdle(f, t, mv, G); if (!f.armed) return base; const k = styleOf(f), S = STANCE[k], two = k === 'thin' ? 0 : 1, tired = 1 - clamp((f.tired - 0.1) / 0.6, 0, 1), sp = Math.hypot(...mv), br = sin(t * (1.7 + tired * 2.2)), w = sin(t * 0.55), m = G.w;
  // standing: wide, low and very still, blade upright beside the face. Only the breath and the tip move
  const low = pose(S, { hip: [w * 0.02, -0.37 - 0.010 * br - 0.03 * tired, 0], hipR: [two ? -0.62 : 0.72, 0.05, 0], chestR: [(two ? -0.44 : 0.60) + 0.03 * w, 0.20 + 0.020 * br + 0.14 * tired, 0], g: two ? [-0.10 + 0.004 * w, -0.215 + 0.010 * br, 0.27] : [-0.16, -0.05 + 0.010 * br, 0.40], b: two ? norm([-0.10 + 0.015 * w, 0.97, 0.16 + 0.02 * br]) : norm([0.05, -0.12 + 0.02 * br, 1]), e: two ? [0.1, -0.15, 1] : [0, -1, -0.1], l: [0.34, 0.10, -0.22], fl: two ? [0.24, 0, 0.43, 0.30, 0, 0.2] : [0.22, 0, -0.42, 1.0, 0, 0.15], fr: two ? [-0.24, 0, -0.41, -0.95, 0, 0.2] : [-0.17, 0, 0.44, 0, 0, 0.1], loco: 1 });
  if (m < 0.02 && !mem.turn) return low;
  // walking: no hurry at all. Upright, shoulders rolling, the sword hanging from one hand. Going round the opponent the whole body faces the way it walks and only the eyes stay on them
  const c = G.c, s = G.s, turn = mem.turn || 0, stroll = pose(S, { hip: [-0.022 * s, -0.030 + 0.006 * G.c2, 0.01], hipR: [-0.16 * c, 0.02, 0.055 * s], chestR: [0.15 * c - turn * 0.42, 0.03, -0.035 * s], g: [-0.27, -0.45 + 0.012 * G.c2, 0.06 + 0.06 * c], b: norm([-0.20, -0.52 + 0.04 * s, 0.80]), e: [0, -0.8, -0.5], two: 0, l: [0.24, -0.46, 0.03 - 0.12 * c], poleL: [0, 0, -0.5], poleR: [0, 0, -0.5], headR: [0, 0.04, 0], look: 1, fl: [0.085, 0, 0.04, 0.10, 0, 0], fr: [-0.085, 0, -0.04, -0.10, 0, 0], loco: 1 });
  let P = blend(low, stroll, ss(0, 0.9, max(m, abs(turn) * 0.5))); P.turn = turn; P.loco = 1;
  // running: chest almost level with the ground, both arms streaming behind, sword trailing like a tail
  const r = f.running ? ss(3.0, 4.8, sp) : 0; if (r > 0) { const R = pose(S, { hipR: [-0.20 * c * m, 0.42, 0.05 * s * m], chestR: [0.16 * c * m, 1.02 + 0.03 * G.c2, 0], hip: [0, -0.13, 0.02], g: [-0.33, -0.22 + 0.02 * s, -0.36], b: norm([-0.16, 0.10 + 0.03 * s, -1]), e: [0, -1, 0], two: 0, l: [0.33, -0.20 - 0.02 * s, -0.40], poleL: [0.2, 0.6, -0.2], poleR: [-0.2, 0.6, -0.2], headR: [0, -0.40, 0], look: 0.75, fl: [0.06, 0, 0, 0, 0, 0], fr: [-0.06, 0, 0, 0, 0, 0], loco: 1 }); P = blend(P, R, r); P.turn = 0; }
  return P;
}
// how far the body turns away to walk round the opponent; eased so it never snaps
export function heading(f, mv, dt, mem) { const sp = Math.hypot(...mv), want = f.act.name === 'idle' && !f.guard.on && !f.running && f.armed && sp > 0.7 && abs(mv[0]) > abs(mv[1]) ? clamp(mv[0] * 0.9, -1.25, 1.25) : 0, v = mem.turn || 0, n = v + (want - v) * (1 - exp(-9 * dt)); mem.turn = abs(n) < 0.01 && !want ? 0 : n; }

// ---- defending: braced behind the blade with the left palm flat against it, driven back a little each time
const GUARDS = {
  heart:  { g: [-0.13, -0.32, 0.33], b: [0.34, 0.93, 0.05], chestR: [-0.20, 0.20, 0], hipR: [-0.45, 0.04, 0], palm: 0.52 }, head: { g: [-0.31, 0.22, 0.27], b: [0.97, 0.20, 0.08], chestR: [-0.12, -0.16, 0], hipR: [-0.35, 0, 0], hip: [0, -0.32, 0.02], palm: 0.58 },
  left:   { g: [0.10, -0.34, 0.29], b: [0.30, 0.94, 0.12], chestR: [0.60, 0.22, 0.10], hipR: [0.10, 0.04, 0], palm: 0.50 }, right: { g: [-0.36, -0.32, 0.20], b: [-0.10, 0.98, 0.14], chestR: [-0.75, 0.20, -0.08], hipR: [-0.65, 0.04, 0], palm: 0.50 },
  lthigh: { g: [0.02, -0.08, 0.33], b: [0.44, -0.88, 0.16], chestR: [0.42, 0.46, 0.06], hipR: [0.10, 0.10, 0], hip: [0, -0.38, 0], palm: 0.34 }, rthigh: { g: [-0.32, -0.10, 0.28], b: [-0.10, -0.98, 0.16], chestR: [-0.55, 0.46, -0.06], hipR: [-0.45, 0.10, 0], hip: [0, -0.38, 0], palm: 0.34 },
};
export function guard(f, t, mv, G, mem) {
  const K = GUARDS[f.guard.spot]; if (!f.armed) return plainIdle(f, t, mv, G); if (mem.spot !== f.guard.spot) { mem.spot = f.guard.spot; mem.at = t; } const x = t - mem.at, k = exp(-x * 7) * sin(min(1, x * 14) * PI / 2), P = pose(STANCE[styleOf(f)], { hip: [0, -0.24, 0], ...K }), b = norm(K.b);
  P.b = b; P.e = norm(cross(b, [0.9, 0.1, 0.1])); P.two = 0; P.l = [0, 1, 2].map(i => K.g[i] + b[i] * K.palm + [0, 0, -0.10][i]); P.poleL = [0.2, -0.2, 0]; P.look = 1; P.loco = 1; P.fl = [0.17, 0, 0.34, 0.15, 0, 0.1]; P.fr = [-0.19, 0, -0.42, -0.85, 0.15, 0.1];
  P.hip[2] -= 0.10 * k; P.hip[1] -= 0.07 * k; P.chestR[1] += 0.16 * k; P.g[2] -= 0.05 * k; P.l[2] -= 0.05 * k; P.g[1] += 0.004 * sin(t * 2); return P;
}

export function kick(f, t, mv, G, mem) {                    // all the way round on the left foot, then the heel comes through at head height
  const a = f.act, W = a.wind, x = clamp(a.t / W, 0, 1), y = clamp((a.t - W) / max(0.05, a.dur - W), 0, 1), P = idle(f, t, mv, G, mem), up = a.t < W ? ss(0.15, 0.85, x) : 1 - ss(0.22, 0.75, y), out = a.t < W ? ss(0.55, 1, x) : 1 - ss(0.12, 0.45, y), on = a.t < W ? ss(0, 0.3, x) : 1 - ss(0.55, 1, y);
  const swing = a.t < W ? pow(x, 1.35) : 1, over = a.t < W ? 0 : (1 - exp(-(a.t - W) / 0.05)) * (1 - ss(0.4, 1, y)), K = pose(P, { hip: [0.05, -0.02 + 0.05 * up, 0.04], hipR: [0.30, -0.30 * out, -0.34 * up], chestR: [-0.30 - 0.3 * over, -0.42 * out + 0.30 * up * (1 - out), 0.56 * up], headR: [0, 0, -0.2 * up], two: 0, g: [-0.42, -0.12, -0.10], b: norm([-0.75, 0.35, -0.45]), e: [0, 1, 0], l: [0.42, 0.02, 0.10], fl: [0.03, 0, 0.0, 0.5, 0.25 * up, 0], fr: [lerp(-0.22, 0.02 + 0.30 * over, out), lerp(0, lerp(0.55, 1.16, out), up), lerp(-0.36, lerp(0.10, 0.80, out), up), -0.1, lerp(0.6, -0.5, out) * up, 0.5 * up], fm: 1, turn: 0, quick: 0.5 });
  const Z = blend(P, K, on); Z.turn = a.t < W ? 2 * PI * swing : 0; Z.fm = on > 0.08 ? 1 : 0; const hop = 0.42 * sin(PI * clamp((a.t - 0.3 * W) / (1.7 * W), 0, 1)); Z.hip[1] += hop; Z.fl[1] += hop * 0.95; Z.fr[1] += hop; Z.kickFoot = 1; Z.loco = 0; return Z;
}
export function disarm(f, t, mv, G, mem) {                  // slips in under the blade with the back half turned, catches the wrist, and unwinds
  const a = f.act, W = a.wind, x = clamp(a.t / W, 0, 1), y = clamp((a.t - W) / max(0.05, a.dur - W), 0, 1), P = idle(f, t, mv, G, mem), k = a.t < W ? pow(ss(0.62, 1, x), 1.2) : 1, z = a.t > W ? 1 - exp(-(a.t - W) / 0.06) : 0;
  const A = pose(P, { hip: [-0.04, -0.40, 0.10], hipR: [-0.85, 0.20, 0], chestR: [-1.35, 0.62, 0.15], g: [-0.24, -0.30, -0.02], b: norm([-0.45, -0.25, -0.85]), e: [0, -1, 0], two: 0, l: [-0.02, -0.02, 0.40], poleL: [0.4, 0.3, 0], fl: [0.14, 0, 0.44, 0, 0, 0.1], fr: [-0.17, 0, -0.34, -0.9, 0, 0] });
  const B = pose(P, { hip: [0.02, -0.20, 0.20], hipR: [0.45, 0, 0], chestR: [0.75, 0.02, 0.05], g: [0.02, 0.02, 0.52], b: norm([0.35, 0.60, 0.70]), e: [-0.6, 0.6, -0.3], two: 0, l: [0.30, -0.10, 0.24], fl: [0.14, 0, 0.44, 0, 0, 0.1], fr: [-0.15, 0, -0.36, -0.6, 0, 0] });
  const E = pose(B, { hip: [0.04, -0.22, 0.20], hipR: [0.85, -0.04, 0], chestR: [1.35, -0.14, 0.12], g: [0.34, 0.34, 0.24], b: norm([0.80, 0.55, -0.30]), l: [0.40, -0.20, -0.18] }), Z = z > 0 ? blend(B, E, z) : blend(A, B, k); Z.quick = 0.5; Z.step = [[0, 0.02, W * 0.55, a.t, 1]]; Z.loco = 0; return y > 0.55 ? blend(Z, P, ss(0.55, 1, y)) : Z;
}

export function dodge(f, t, mem) {
  const a = f.act, d = a.dur, x = clamp(a.t / d, 0, 1), P = idle(f, t, [0, 0], { w: 0, run: 0, c: 0, s: 0, c2: 0, shuf: 0 }, {});
  if (a.kind === 'side') {                                  // drops under the cut: hips near the floor, body laid over the bent leg, the other leg stretched out
    const s = -a.side, k = ss(0, 0.20, x) * (1 - ss(0.62, 1, x)), Z = pose(P, { hip: [s * 0.16, -0.44, 0.02], hipR: [-s * 0.25, 0.30, -s * 0.20], chestR: [s * 0.62, 0.78, -s * 0.42], headR: [0, -0.15, s * 0.25], g: [-0.34, -0.14, -0.10], b: norm([-0.80, 0.10, -0.55]), e: [0, 1, 0], two: 0, l: [0.36, -0.34, 0.16], fl: s > 0 ? [0.26, 0, 0.14, 0.5, 0, 0.4] : [0.62, 0, 0.02, 0.2, 0, 0], fr: s > 0 ? [-0.62, 0, 0.02, -0.2, 0, 0] : [-0.26, 0, 0.14, -0.5, 0, 0.4], fm: 1, loco: 0 }), R = blend(P, Z, k); R.fm = x > 0.03 && x < 0.86 ? 1 : 0; R.loco = 0; R.quick = 0.6; return R;
  }
  if (a.kind === 'back') {                                  // a high floating hop that turns over backwards, knees up and arms open, into a crouch
    const h = pow(sin(PI * clamp((x - 0.06) / 0.72, 0, 1)), 0.8), land = ss(0.62, 0.80, x) * (1 - ss(0.86, 1, x)), go = ss(0, 0.14, x) * (1 - ss(0.84, 1, x)), Z = pose(P, { hip: [0, -0.10 + 0.95 * h - 0.30 * land, -0.05], hipR: [-0.30, -0.30 * h + 0.16 * land, 0], chestR: [-0.20, 0.24 * h + 0.40 * land, 0], headR: [0, -0.05, 0], g: [-0.42, -0.02 + 0.08 * h, 0.12], b: norm([-0.55, 0.25, 0.75]), e: [0, 1, -0.3], two: 0, l: [0.44, 0.04 + 0.08 * h, 0.12], fl: [0.13, 1.12 * h, 0.30 - 0.05 * h, 0.1, 0.45 * h, 0.1], fr: [-0.14, 0.98 * h, -0.18 + 0.20 * h, -0.4, 0.9 * h, 0.1], fm: 1, loco: 0 }), R = blend(P, Z, go); R.tumble = x < 0.80 ? -2 * PI * ss(0.08, 0.68, x) : 0; if (x >= 0.68) R.tumble = 0; R.pivot = 0.85 + 0.95 * h; R.fm = x > 0.03 && x < 0.90 ? 1 : 0; R.loco = 0; R.quick = 0.6; return R;
  }
  if (a.kind === 'slide') {                                 // skates in on one knee, chest forward, sword held straight out to the side and dragging a line
    const k = ss(0, 0.16, x) * (1 - ss(0.80, 1, x)), w = sin(x * 40) * 0.012, Z = pose(P, { hip: [0, -0.53, -0.04], hipR: [-0.20, 0.10, 0.06], chestR: [-0.50, 0.42 + w, 0.10], headR: [0, -0.12, 0], g: [-0.52, -0.16 + w, 0.02], b: norm([-0.86, -0.16, -0.48]), e: [0, -1, 0], two: 0, l: [0.28, -0.12, 0.38], poleL: [0.4, 0.3, 0], fl: [0.13, 0, 0.42, 0.05, 0, 0.05], fr: [-0.12, 0.02, -0.40, -0.1, 1.05, 0], fm: 1, loco: 0 }), R = blend(P, Z, k); R.fm = x > 0.03 && x < 0.92 ? 1 : 0; R.loco = 0; return R;
  }
  const c = ss(0, 0.13, x) * (1 - ss(0.84, 1, x)), r = ss(0.02, 0.92, x) * 0.35 + clamp((x - 0.02) / 0.90, 0, 1) * 0.65;                    // two turns as a tight little ball
  const B = pose(P, { hip: [0, -0.56, 0], hipR: [0, 1.0, 0], chestR: [0, 2.05, 0], headR: [0, 0.70, 0], look: 0, g: [-0.24, -0.28, 0.12], b: norm([-0.96, 0.10, 0.10]), e: [0, 1, 0], two: 0, l: [0.12, -0.32, 0.20], r: [-0.12, -0.32, 0.20], fl: [0.09, 0.16, 0.12, 0, 0.9, 0.2], fr: [-0.09, 0.16, 0.10, 0, 0.9, 0.2], fm: 1 }), S = blend(P, B, c); S.fm = c > 0.1 ? 1 : 0; S.tumble = x > 0.93 ? 0 : r * 4 * PI; S.pivot = 0.42; S.hug = c; return S;
}

export function hurt(f, t, mv, G, mem) {                    // the hit goes through the body like a whip: hips first, then chest, then head and arms, and the feet stumble after it
  const a = f.act, T = a.t, P = idle(f, t, mv, G, mem), wave = (d, w) => { const x = T - d; return x <= 0 ? 0 : sin(min(1, x * 15) * PI / 2) * exp(-max(0, x - 0.07) * w); }, h = wave(0, 5.5), c = wave(0.025, 4.6), e = wave(0.06, 4.0), s = a.spot, m = s === 'right' || s === 'rthigh' ? -1 : 1, K = 1 - ss(0.75, 1, T / a.dur);
  const back = s === 'head' ? -1 : 1; P.hip = [P.hip[0] - m * 0.12 * h, P.hip[1] - (s.endsWith('thigh') ? 0.24 : 0.10) * h, P.hip[2] - 0.20 * h]; P.hipR = [P.hipR[0] + m * 0.45 * h, P.hipR[1] + 0.12 * back * h, P.hipR[2] - m * 0.14 * h];
  P.chestR = [P.chestR[0] + m * 1.00 * c, P.chestR[1] + (s === 'head' ? -0.72 : s === 'back' ? -0.60 : 0.70) * c, P.chestR[2] - m * 0.40 * c]; P.headR = [m * 0.35 * e, (s === 'head' ? -0.6 : 0.5) * e, m * 0.35 * e]; P.look = 1 - 0.85 * min(1, e);
  const k = min(1, e * 1.2) * K; P.two = k > 0.3 ? 0 : P.two; P.g = mixv(P.g, [-0.48, 0.10, 0.10], k); P.b = norm(mixv(P.b, [-0.70, 0.55, 0.30], k)); P.l = mixv(P.l, [0.46, 0.14, 0.14], k); P.fr = [-0.20, 0, -0.50, -0.8, 0, 0]; const up = 0.30 * sin(PI * clamp(T / 0.30, 0, 1)); if (up > 0) { P.fm = 1; P.hip[1] += up; P.fl = [0.14, up * 1.5, 0.34, 0.1, -0.4, 0]; P.fr = [-0.18, up * 1.1, 0.02, -0.6, -0.2, 0]; } P.loco = 0; P.quick = 0.6; return P;
}

export function death(f, t) {                               // run through: a long frozen moment on the feet, one step that does not hold, then down on the knees and folding over
  const T = f.act.t, P = idle(f, 0, [0, 0], { w: 0, run: 0, c: 0, s: 0, c2: 0, shuf: 0 }, {}), sh = sin(t * 38) * 0.006;
  const hit = pose(P, { hip: [0, -0.06, -0.12], hipR: [-0.10, 0.20, 0], chestR: [-0.12, 0.62 + sh, 0], headR: [0, 0.28, 0], look: 0, two: 0, g: [-0.30, -0.36, 0.16], b: norm([-0.35, -0.55, 0.75]), l: [0.03, -0.12, 0.20], fl: [0.12, 0, 0.22, 0.1, 0, 0], fr: [-0.14, 0, -0.26, -0.6, 0, 0], quick: 0.6 });
  const sway = pose(hit, { hip: [0.05, -0.12, 0.10], hipR: [0.10, 0.10, 0.08], chestR: [0.10, 0.32, -0.16], headR: [0.1, 0.15, -0.1], g: [-0.36, -0.42, 0.02], l: [0.04, -0.12, 0.19], fr: [-0.14, 0, 0.26, -0.1, 0, 0], fl: [0.12, 0, -0.08, 0.3, 0, 0], step: [[1, 1.00, 1.28, T, 0]] });
  const knees = pose(sway, { hold: 0, hip: [0, -0.52, 0.02], hipR: [0, 0.06, 0], chestR: [0.05, 0.34, -0.04], headR: [0, 0.40, 0], r: [-0.25, -0.50, 0.06], l: [0.06, -0.16, 0.20], fl: [0.12, 0.03, -0.32, 0.1, 1.15, 0], fr: [-0.12, 0.03, -0.32, -0.1, 1.15, 0], fm: 1, step: null });
  const bow = pose(knees, { hip: [0, -0.60, -0.10], hipR: [0, 0.80, 0], chestR: [0.10, 1.72, 0.04], headR: [0, 0.35, 0], r: [-0.27, -0.62, 0.62], l: [0.16, -0.60, 0.40], poleR: [-0.6, 0.6, 0], poleL: [0.6, 0.6, 0] });
  if (T < 1.0) return blend(P, hit, ss(0, 0.07, T)); if (T < 1.5) return blend(hit, sway, ss(1.0, 1.35, T)); if (T < 2.05) { const k = pow(clamp((T - 1.5) / 0.42, 0, 1), 1.8), S = blend(sway, knees, k); S.fm = 1; return S; } const S = blend(knees, bow, pow(ss(2.05, 2.75, T), 1.3)); S.fm = 1; return S;
}

export function choose(f, t, mv, tg, G, mem) {
  const a = f.act; switch (a.name) {
    case 'strike': return strike(f, t, mv, tg(), G, mem); case 'kick': return kick(f, t, mv, G, mem); case 'disarm': return disarm(f, t, mv, G, mem); case 'dodge': return dodge(f, t, mem); case 'hurt': return hurt(f, t, mv, G, mem); case 'dead': return death(f, t);
    case 'idle': case 'recoil': return f.winT !== undefined ? null : f.guard.on || a.name === 'recoil' ? guard(f, t, mv, G, mem) : idle(f, t, mv, G, mem);
  } return null;                                             // anything else keeps the plain style
}
