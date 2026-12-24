// Every move as a pose over time. Units are the hero's body in metres; the rig rescales them for other bodies.
// g = sword grip, b = blade direction, e = edge direction, l / r = free hands, all seen from between the shoulders.
import { SPOT_RULES } from '../game/rules.js';
const { sin, cos, PI, min, max, abs, exp } = Math, D = PI / 180;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const spin = (v, n, a) => { const c = cos(a), s = sin(a), k = cross(n, v), d = dot(n, v) * (1 - c); return [0, 1, 2].map(i => v[i] * c + k[i] * s + n[i] * d); };

const STANCE = {
  long:  { hipR: [-0.42, 0.04, 0], chestR: [-0.30, 0.10, 0], hip: [0, -0.055, 0], g: [-0.02, -0.25, 0.33], b: [0.05, 0.80, 0.60], e: [0, -0.6, 0.8], two: 1, l: [0.2, -0.3, 0.2], fl: [0.10, 0, 0.23, 0.10, 0, 0], fr: [-0.13, 0, -0.25, -0.75, 0.10, 0] },
  thin:  { hipR: [0.62, 0.02, 0], chestR: [0.55, 0.04, 0], hip: [0, -0.060, 0], g: [-0.13, -0.17, 0.40], b: [0.12, 0.42, 0.90], e: [0, -0.9, 0.42], two: 0, l: [0.33, -0.06, -0.14], poleL: [0.2, -0.2, -0.3], fl: [0.15, 0, -0.26, 1.05, 0.05, 0], fr: [-0.06, 0, 0.26, 0.0, 0, 0] },
  great: { hipR: [-0.55, 0.04, 0], chestR: [-0.50, 0.08, 0], hip: [0, -0.075, 0], g: [-0.20, -0.10, 0.20], b: [-0.34, 0.86, -0.38], e: [0.3, 0.4, 0.8], two: 1, l: [0.2, -0.3, 0.2], fl: [0.13, 0, 0.26, 0.10, 0, 0], fr: [-0.17, 0, -0.27, -0.85, 0.08, 0] },
  fist:  { hipR: [-0.38, 0.05, 0], chestR: [-0.28, 0.16, 0], hip: [0, -0.07, 0], g: [-0.1, -0.2, 0.3], b: [0, 1, 0], e: [0, 0, 1], two: 0, hold: 0, r: [-0.13, -0.02, 0.26], l: [0.12, 0.00, 0.34], fl: [0.12, 0, 0.21, 0.10, 0, 0], fr: [-0.14, 0, -0.22, -0.7, 0.12, 0] },
};
const REST = { hip: [0, 0, 0], hipR: [0, 0, 0], chestR: [0, 0, 0], headR: [0, 0, 0], look: 1, g: [0, -0.2, 0.3], b: [0, 1, 0], e: [0, 0, 1], hold: 1, two: 1, l: [0.2, -0.3, 0.2], r: [-0.2, -0.3, 0.2], poleL: [0, 0, 0], poleR: [0, 0, 0], fl: [0.1, 0, 0.2, 0.1, 0, 0], fr: [-0.1, 0, -0.2, -0.6, 0, 0], fm: 0, tumble: 0, lay: 0, pivot: 0.5, sink: 0, quick: 1 };
export const pose = (...parts) => { const P = {}; for (const k in REST) { P[k] = REST[k]; for (const p of parts) if (p && p[k] !== undefined) P[k] = p[k]; if (Array.isArray(P[k])) P[k] = [...P[k]]; } return P; };
export function blend(A, B, w) {
  if (w <= 0) return A; if (w >= 1) return B; const P = {};
  for (const k in REST) P[k] = Array.isArray(A[k]) ? A[k].map((v, i) => lerp(v, B[k][i], w)) : k === 'hold' || k === 'fm' ? (w < 0.5 ? A[k] : B[k]) : lerp(A[k], B[k], w);
  P.b = norm(P.b); P.e = norm(P.e); return P;
}
export const styleOf = f => (f.armed ? f.weaponId : 'fist');

export function idle(f, t, mv) {
  const S = STANCE[styleOf(f)], P = pose(S), tired = 1 - clamp((f.tired - 0.1) / 0.6, 0, 1), br = sin(t * (2.1 + tired * 2.4)) * (0.6 + tired * 1.6);
  P.g[1] += br * 0.007 - tired * 0.05; P.g[0] += sin(t * 0.9) * 0.006; P.chestR[1] += br * 0.012 + tired * 0.16; P.hip[1] -= tired * 0.03 + abs(br) * 0.002; P.b[1] -= tired * 0.22; P.l[1] += br * 0.008; P.r[1] += br * 0.008; P.headR[1] += tired * 0.10;
  // lean with the movement: mv = [sideways (+ left), forward] in metres per second
  const [sx, sz] = mv, sp = Math.hypot(sx, sz); P.chestR[1] += clamp(sz * 0.045, -0.12, 0.16); P.chestR[2] -= clamp(sx * 0.035, -0.12, 0.12); P.hipR[2] -= clamp(sx * 0.02, -0.07, 0.07); P.hip[1] -= min(0.03, sp * 0.01);
  if (f.running) {
    const w = ss(3.0, 4.8, sp), k = sin(t * 13), R = pose(S, { hipR: [0.0, 0.16, 0], chestR: [k * 0.16, 0.42, 0], hip: [0, -0.07, 0.03], g: [-0.27, -0.27, -0.08 + k * 0.05], b: [-0.30, -0.12, -0.95], e: [0, -1, 0.1], two: 0, l: [0.17, -0.20, 0.14 - k * 0.22], r: [-0.17, -0.20, 0.14 + k * 0.22], poleL: [0.2, 0, -0.6], headR: [0, -0.22, 0], look: 0.6, fl: [0.07, 0, 0, 0, 0, 0], fr: [-0.07, 0, 0, 0, 0, 0] });
    return blend(P, R, w);
  }
  return P;
}

const GUARDS = {
  heart:  { g: [0.03, -0.25, 0.33], b: [-0.12, 0.97, 0.20], chestR: [-0.18, 0.02, 0], hipR: [-0.30, 0, 0] },
  head:   { g: [-0.25, 0.27, 0.27], b: [0.94, 0.30, 0.16], chestR: [-0.10, -0.10, 0], hip: [0, -0.10, 0.02], hipR: [-0.25, 0, 0] },
  left:   { g: [0.27, -0.27, 0.22], b: [0.16, 0.97, 0.14], chestR: [0.42, 0.06, 0.05], hipR: [0.12, 0, 0], poleR: [0.6, 0.3, 0.4] },
  right:  { g: [-0.30, -0.27, 0.22], b: [-0.16, 0.97, 0.14], chestR: [-0.55, 0.06, -0.05], hipR: [-0.50, 0, 0] },
  lthigh: { g: [0.17, -0.20, 0.31], b: [0.26, -0.93, 0.26], chestR: [0.34, 0.26, 0.04], hipR: [0.10, 0.05, 0], hip: [0, -0.13, 0], poleR: [-0.4, 1.3, 0], poleL: [0.4, 1.0, 0] },
  rthigh: { g: [-0.24, -0.20, 0.30], b: [-0.24, -0.93, 0.27], chestR: [-0.46, 0.26, -0.04], hipR: [-0.40, 0.05, 0], hip: [0, -0.13, 0], poleR: [-0.4, 1.0, 0], poleL: [0.4, 1.2, 0] },
};
export function guard(f, t, mv) {
  const P = idle(f, t, mv), G = pose(STANCE[styleOf(f)], GUARDS[f.guard.spot]); G.look = 1; G.e = norm(cross(G.b, [0.9, 0.1, 0.1]));
  if (f.weaponId === 'thin') { G.two = 0; G.l = [0.30, -0.12, -0.08]; G.fl = P.fl; G.fr = P.fr; }
  G.chestR[1] += P.chestR[1] * 0.35; G.g[1] += sin(t * 2.2) * 0.004; return G;
}

// ---- strikes: hands lead, blade follows, and the cut passes exactly through the target
const SWEEP = {                                             // side: which way it turns, dip: how steeply it falls
  left: [1, 0.36], back: [1, 0.42], lthigh: [1, 0.60], right: [-1, 0.36], rthigh: [-1, 0.60], head: [0.18, 1.45],
};
export function strike(f, t, mv, tg) {
  const a = f.act, W = a.wind, R = max(0.05, a.dur - W), st = STANCE[f.weaponId], heavy = f.weaponId === 'great', one = f.weaponId === 'thin';
  const swing = min(W * 0.46, (heavy ? 0.16 : one ? 0.085 : 0.115) * (1 + 0.3 * (f.tell > 1.3 ? 1 : 0))), T = a.t, y = clamp((T - W) / R, 0, 1);
  const c = [0, 0.05, 0.04], rel = [0, 1, 2].map(i => tg[i] - c[i]); let dist = Math.hypot(...rel); const u = norm(rel), bl = f.weapon.blade * 0.66 + 0.06;
  const lunge = clamp((dist - bl - 0.46) * 0.9, 0, 0.36), ext = clamp(dist - bl - lunge * 0.8, 0.24, 0.55);
  if (a.spot === 'heart') return thrust(f, T, W, R, swing, y, u, c, ext, lunge, st, mv, t);
  const [side, dip] = SWEEP[a.spot], n0 = norm([sin(dip), side * cos(dip), 0]), n = norm(n0.map((v, i) => v - u[i] * dot(n0, u)));
  const g0 = (side < 0 ? -58 : abs(side) < 0.5 ? -82 : -78) * D, b0 = (heavy ? -158 : one ? -128 : -146) * D;
  let g, b, rad, go = 0, pre = clamp(T / (W - swing), 0, 1);
  if (T < W - swing) { const k = 0.9 + 0.12 * pre; g = g0 * k; b = b0 * k; rad = 0.31; }
  else if (T < W) { const q = (T - W + swing) / swing; g = lerp(g0 * 1.02, 5 * D, sin(q * PI / 2)); b = lerp(b0 * 1.02, 0, Math.pow(q, 1.75)); rad = lerp(0.31, ext, q); go = q; }
  else if (a.result === 'block' || a.result === 'perfect') { const r = exp(-y * 3.4) * sin(min(1, y * 7) * PI / 2); g = (5 - 26 * r) * D; b = -46 * r * D; rad = lerp(ext, 0.33, min(1, y * 4)); go = 1 - y * 0.6; }
  else { const q = 1 - exp(-y * (a.result === 'hit' ? 5.2 : 6.5)); g = (5 + 66 * q) * D; b = (0 + (heavy ? 140 : 122) * q) * D; rad = lerp(ext, 0.36, q); go = 1; }
  const gd = spin(u, n, g), bd = spin(u, n, b), tw = n[1] * sin(g), pi = n[0] * sin(g), low = clamp(-u[1], 0, 1);
  const P = pose(st, {
    g: [0, 1, 2].map(i => c[i] + gd[i] * rad), b: bd, e: cross(n, bd), two: one ? 0 : 1, look: 1,
    chestR: [0.92 * tw + 0.10 * go * side, 0.10 + 0.42 * max(-0.55, pi) + 0.30 * low * go + 0.12 * go, -0.14 * n[1] * go], hipR: [0.52 * tw + (side < 0 ? 0.2 : -0.2) * (1 - go), 0.08 * go + 0.1 * low, 0],
    hip: [0, -0.07 - 0.10 * go - 0.16 * low * go, lunge * go + 0.05 * go - 0.05 * (1 - go) * pre], l: [0.30, -0.02 - 0.10 * go, -0.20], poleL: [0.3, 0, -0.4],
  });
  // step through with the foot on the swinging side
  if (go > 0.05) { const r = side > 0; if (!one) { P.fl = r ? [0.12, 0, -0.24, 0.65, 0.12, 0] : [0.10, 0, 0.34 + lunge * 0.8, 0.05, 0, 0]; P.fr = r ? [-0.10, 0, 0.36 + lunge * 0.8, -0.05, 0, 0] : [-0.13, 0, -0.26, -0.7, 0.14, 0]; } else P.fr = [-0.06, 0, 0.42 + lunge, 0, 0, 0]; P.quick = 0.62; }
  return y > 0.38 ? blend(P, idle(f, t, mv), ss(0.38, 1, y)) : P;
}
function thrust(f, T, W, R, swing, y, u, c, ext, lunge, st, mv, t) {
  const a = f.act, one = f.weaponId === 'thin', pre = clamp(T / (W - swing), 0, 1), back = one ? [-0.24, 0.02, 0.02] : [-0.20, 0.13, 0.05];
  let go; if (T < W - swing) go = -0.12 * pre; else if (T < W) go = Math.pow((T - W + swing) / swing, 1.5); else if (a.result === 'block' || a.result === 'perfect') go = 1 - 0.75 * sin(min(1, y * 3) * PI / 2); else go = y < 0.28 ? 1 : 1 - ss(0.28, 0.8, y) * 0.9;
  const hit = [0, 1, 2].map(i => c[i] + u[i] * (ext + 0.04)), k = max(0, go), up = clamp(1 - k, 0, 1);
  const bd = norm([u[0] + 0.10 * up, u[1] - 0.06 * up, u[2]]), P = pose(st, {
    g: [0, 1, 2].map(i => lerp(back[i], hit[i], go)), b: bd, e: [0.25, 1, 0], two: one ? 0 : 1, chestR: [lerp(-0.85, one ? 0.75 : 0.10, k), 0.06 + 0.24 * k, 0], hipR: [lerp(-0.55, one ? 0.6 : 0.0, k), 0.10 * k, 0],
    hip: [0, -0.08 - 0.13 * k, -0.07 * up + (lunge + 0.10) * k], l: [0.28, 0.02, lerp(0.22, -0.30, k)], poleL: [0.3, 0.1, -0.2], poleR: [-0.5, 0.5, 0], look: 1,
  });
  if (a.result === 'block' || a.result === 'perfect') { const r = exp(-y * 4) * sin(min(1, y * 6) * PI / 2); P.b = norm([P.b[0] + 0.55 * r, P.b[1] + 0.75 * r, P.b[2]]); P.g[1] += 0.10 * r; }
  if (k > 0.04) { if (one) P.fr = [-0.05, 0, 0.50 + lunge, 0, 0, 0]; else { P.fr = [-0.09, 0, 0.42 + lunge * 0.9, -0.05, 0, 0]; P.fl = [0.12, 0, -0.30, 0.6, 0.2, 0]; } P.quick = 0.6; }
  return y > 0.45 ? blend(P, idle(f, t, mv), ss(0.45, 1, y)) : P;
}

export function kick(f, t, mv) {
  const a = f.act, k = a.t < a.wind ? ss(0, a.wind, a.t) : 1 - ss(0.1, 0.75, (a.t - a.wind) / max(0.05, a.dur - a.wind)), up = ss(0.0, 0.55, k), out = ss(0.55, 1, k), P = idle(f, t, mv);
  const K = pose(P, { hip: [0.03, -0.03, 0.10 * out - 0.03 * up], hipR: [0.10, -0.24 * out, 0], chestR: [-0.12, -0.34 * out - 0.05, 0], fr: [-0.05, 0.42 * up + 0.42 * out, lerp(0.12, 0.88, out), 0, lerp(0.35, -0.75, out), 0], fl: [0.05, 0, 0.02, 0.35, 0, 0] });
  if (f.armed && f.weaponId !== 'thin') { K.g = [-0.12, -0.20, 0.24]; K.b = norm([-0.3, 0.9, 0.1]); } K.kickFoot = 1; return blend(P, K, max(up, out));
}
export function punch(f, t, mv) {
  const a = f.act, k = a.t < a.wind ? Math.pow(a.t / a.wind, 1.6) : 1 - ss(0.1, 0.9, (a.t - a.wind) / max(0.05, a.dur - a.wind)), P = idle(f, t, mv), low = a.spot === 'lthigh' || a.spot === 'rthigh' ? -0.32 : a.spot === 'head' ? 0.12 : -0.08;
  const h = a.side ? 'l' : 'r', x = a.side ? 0.02 : -0.02; P[h] = [lerp(P[h][0], x, k), lerp(P[h][1], low, k), lerp(P[h][2], 0.56, k)]; P.chestR[0] += (a.side ? -0.55 : 0.75) * k; P.hipR[0] += (a.side ? -0.2 : 0.35) * k; P.chestR[1] += 0.12 * k; P.hip[2] += 0.10 * k; return P;
}
export function disarm(f, t, mv) {                          // a rising twist that catches the other blade
  const a = f.act, x = a.t / a.wind, y = clamp((a.t - a.wind) / max(0.05, a.dur - a.wind), 0, 1), P = idle(f, t, mv), k = a.t < a.wind ? ss(0.45, 1, x) : 1;
  const A = pose(P, { g: [-0.20, -0.32, 0.16], b: norm([-0.55, -0.35, 0.55]), chestR: [-0.7, 0.24, 0], hip: [0, -0.14, 0] }), C = pose(P, { g: [0.10, 0.12, 0.46], b: norm([0.55, 0.72, 0.50]), chestR: [0.42, -0.02, 0], hip: [0, -0.05, 0.12], fr: [-0.10, 0, 0.32, 0, 0, 0], quick: 0.7 });
  const S = blend(A, C, k); S.b = norm(spin(S.b, [0, 0, 1], k * 4.2 * (1 - k) * 2)); return y > 0.4 ? blend(S, P, ss(0.4, 1, y)) : S;
}
export function dodge(f, t, mv) {
  const a = f.act, x = clamp(a.t / a.dur, 0, 1), P = idle(f, t, [0, 0]), k = sin(PI * min(1, x * 1.15));
  if (a.kind === 'side') { const s = -a.side; return pose(P, { hip: [s * 0.05 * k, P.hip[1] - 0.15 * k, 0], chestR: [P.chestR[0], P.chestR[1] + 0.10 * k, -s * 0.30 * k], hipR: [P.hipR[0], P.hipR[1], -s * 0.16 * k], fm: x < 0.7 ? 1 : 0, fl: [0.15 + s * (0.10 - 0.25 * x) * k, 0.10 * k * (s > 0 ? 1 : 0.6), P.fl[2] * 0.8, P.fl[3], 0.3 * k, 0], fr: [-0.15 + s * (0.10 - 0.25 * x) * k, 0.10 * k * (s < 0 ? 1 : 0.6), P.fr[2] * 0.8, P.fr[3], 0.3 * k, 0] }); }
  if (a.kind === 'back') return pose(P, { hip: [0, P.hip[1] - 0.10 * k, -0.05 * k], chestR: [P.chestR[0], P.chestR[1] + 0.26 * k, 0], fm: x < 0.75 ? 1 : 0, fl: [0.10, 0.09 * k, P.fl[2] + 0.22 * k, P.fl[3], 0.25 * k, 0], fr: [-0.12, 0.07 * k, P.fr[2] + 0.10 * k, P.fr[3], 0.5 * k, 0] });
  if (a.kind === 'slide') {
    const d = ss(0, 0.22, x) * (1 - ss(0.70, 1, x)), S = pose(P, { hip: [0, -0.64, -0.10], hipR: [0.25, -0.62, 0.12], chestR: [0.35, -0.36, 0.10], headR: [0, 0.25, 0], g: [-0.34, 0.00, -0.06], b: norm([-0.62, 0.30, -0.72]), e: [0, 1, 0], two: 0, l: [0.34, -0.50, -0.26], poleL: [0.5, 0.4, -0.5], fl: [0.09, 0.0, 0.78, 0.05, -0.65, 0], fr: [-0.10, 0.02, 0.22, -0.2, 0.2, 0.5], fm: 1 });
    return blend(P, S, d);
  }
  const r = ss(0.04, 0.90, x), c = ss(0, 0.16, x) * (1 - ss(0.80, 1, x));                     // roll
  const B = pose(P, { hip: [0, -0.46, 0], hipR: [0, 0.75, 0], chestR: [0, 1.75, 0], headR: [0, 0.55, 0], look: 0, g: [-0.26, -0.30, 0.10], b: norm([-0.92, 0.15, 0.30]), e: [0, 1, 0], two: 0, l: [0.15, -0.34, 0.22], r: [-0.15, -0.34, 0.22], fl: [0.10, 0.20, 0.10, 0, 0.7, 0], fr: [-0.10, 0.20, 0.06, 0, 0.7, 0], fm: 1 });
  const S = blend(P, B, c); S.fm = c > 0.1 ? 1 : 0; S.tumble = r * 2 * PI; S.pivot = 0.50; S.sink = -0.10 * c; if (x > 0.93) S.tumble = 0; return S;
}

export function hurt(f, t, mv) {
  const a = f.act, e = exp(-a.t * 5.5), k = sin(min(1, a.t * 14) * PI / 2) * e * 1.25, P = idle(f, t, mv), s = a.spot, c = P.chestR, h = P.hip;
  if (s === 'head') { P.headR = [0.2 * k, -0.55 * k, 0.25 * k]; c[1] -= 0.38 * k; h[2] -= 0.10 * k; }
  else if (s === 'left' || s === 'right') { const m = s === 'left' ? 1 : -1; c[2] -= m * 0.42 * k; c[0] += m * 0.35 * k; c[1] += 0.30 * k; h[0] -= m * 0.07 * k; h[1] -= 0.08 * k; P.headR[1] += 0.25 * k; }
  else if (s === 'lthigh' || s === 'rthigh') { const m = s === 'lthigh' ? 1 : -1; h[1] -= 0.22 * k; P.hipR[2] += m * 0.22 * k; c[1] += 0.38 * k; h[0] += m * 0.05 * k; P.headR[1] += 0.15 * k; }
  else if (s === 'back') { c[1] -= 0.55 * k; h[2] += 0.14 * k; P.headR[1] -= 0.35 * k; }
  else { c[1] += 0.45 * k; h[2] -= 0.14 * k; h[1] -= 0.08 * k; P.headR[1] += 0.2 * k; }
  P.g[2] -= 0.06 * k; P.g[1] -= 0.10 * k; P.b = norm([P.b[0] - 0.5 * k, P.b[1], P.b[2]]); P.two = k > 0.35 ? 0 : P.two; P.l = [0.24 + 0.1 * k, -0.18, 0.18]; P.quick = 0.7; return P;
}
export function stagger(f, t, mv) {
  const a = f.act, y = a.t / a.dur, P = idle(f, t, mv);
  if (a.why === 'perfect') {                                // sword thrown up and back, chest wide open
    const k = ss(0, 0.14, y) * (1 - ss(0.62, 1, y)), w = sin(a.t * 16) * exp(-a.t * 4) * 0.08;
    return blend(P, pose(P, { g: [-0.40, 0.26, 0.00], b: norm([-0.55, 0.62, -0.55]), e: [0, 0.3, 1], two: 0, l: [0.42, 0.06, 0.02], chestR: [-0.35 + w, -0.42, 0.10], hipR: [-0.30, -0.14, 0], hip: [0, -0.10, -0.12], headR: [0, 0.20, 0], fl: [0.13, 0, 0.18, 0.1, 0, 0], fr: [-0.16, 0, -0.42, -0.7, 0.1, 0], quick: 0.6 }), k);
  }
  const k = ss(0, 0.12, y) * (1 - ss(0.5, 1, y));
  if (a.why === 'clash' || a.why === 'aura') return blend(P, pose(P, { g: [-0.16, 0.02, 0.18], b: norm([-0.25, 0.85, -0.1]), chestR: [-0.35, -0.22, 0], hip: [0, -0.09, -0.12], quick: 0.6 }), k);
  if (a.why === 'disarm') return blend(P, pose(P, { r: [-0.40, 0.14, 0.10], l: [0.30, -0.10, 0.22], hold: 0, chestR: [-0.55, -0.12, 0.08], hip: [0, -0.08, -0.08], quick: 0.7 }), k);
  return blend(P, pose(P, { chestR: [-0.10, 0.72, 0], hipR: [-0.2, 0.20, 0], hip: [0, -0.16, -0.24], headR: [0, 0.10, 0], g: [-0.14, -0.30, 0.26], b: norm([-0.5, 0.25, 0.8]), two: 0, l: [0.10, -0.36, 0.20], fl: [0.12, 0, 0.30, 0.1, 0, 0], fr: [-0.14, 0, -0.10, -0.6, 0.15, 0], quick: 0.6 }), k);
}
export function patch(f, t) {                               // down on one knee, leaning on the sword
  const a = f.act, k = ss(0, 0.32, a.t), w = sin(a.t * 9) * 0.012, sp = f.wounds.length ? f.wounds[f.wounds.length - 1].spot : 'left', P = idle(f, t, [0, 0]);
  const l = { head: [0.06, 0.26, 0.16], left: [0.12, -0.22, 0.14], right: [-0.06, -0.22, 0.18], lthigh: [0.12, -0.42, 0.24], rthigh: [-0.04, -0.42, 0.22], heart: [0.04, -0.08, 0.17], back: [0.14, -0.26, 0.10] }[sp];
  return blend(P, pose(P, { hip: [0.02, -0.46, -0.02], hipR: [-0.10, 0.06, 0], chestR: [-0.06, 0.34, 0], headR: [0.12, 0.26, 0], look: 0.35, g: [-0.27, -0.02, 0.38], b: [0.03, -1, 0.05], e: [0, 0, 1], two: 0, r: [-0.2, -0.36, 0.26], l: [l[0], l[1] + w, l[2]], poleL: [0.4, 0.3, 0], poleR: [-0.5, 0.6, 0], fl: [0.10, 0, 0.26, 0.05, 0, 0], fr: [-0.10, 0.02, -0.34, -0.12, 1.05, 0], quick: 0.7 }), k);
}
export function grab(f, t, mv) { const k = sin(PI * clamp(f.act.t / f.act.dur, 0, 1)), P = idle(f, t, mv); return blend(P, pose(P, { hip: [0, -0.36, 0.04], chestR: [-0.35, 0.95, 0], headR: [0, 0.1, 0], look: 0.4, r: [-0.14, -0.78, 0.40], l: [0.22, -0.42, 0.10], hold: 0 }), k); }
export function rise(f, t) {                                // last stand begins: hunched, then a roar
  const y = f.act.t / f.act.dur, P = idle(f, t, [0, 0]), A = pose(P, { hip: [0, -0.26, 0], chestR: [0, 0.72, 0], headR: [0, 0.35, 0], look: 0, g: [-0.22, -0.34, 0.20], b: norm([-0.4, -0.7, 0.5]), two: 0, l: [0.18, -0.36, 0.24] });
  const B = pose(P, { hip: [0, -0.06, 0.02], chestR: [0, -0.34, 0], headR: [0, -0.34, 0], look: 0.2, g: [-0.42, -0.22, 0.02], b: norm([-0.72, 0.10, 0.42]), two: 0, l: [0.44, -0.22, 0.00], r: [-0.44, -0.22, 0], fl: [0.20, 0, 0.08, 0.35, 0, 0], fr: [-0.20, 0, -0.08, -0.35, 0, 0] });
  return blend(A, B, ss(0.30, 0.62, y));
}
export function feint(f, t, mv) { const P = idle(f, t, mv); P.chestR[0] += 0.1; return P; }

export function death(f, t) {
  const a = f.act, T = a.t, P = idle(f, 0, [0, 0]);
  const jolt = pose(P, { hip: [0, -0.10, -0.10], chestR: [-0.1, a.cause === 'heart' ? 0.36 : -0.24, 0], headR: [0, a.cause === 'heart' ? 0.25 : -0.35, 0], look: 0, two: 0, l: [0.10, -0.14, 0.22], g: [-0.26, -0.26, 0.20], b: norm([-0.5, 0.2, 0.7]), quick: 0.6 });
  const knees = pose(P, { hold: 0, two: 0, hip: [0, -0.50, 0.02], hipR: [0, 0.05, 0], chestR: [0, 0.26, 0.05], headR: [0, 0.55, 0], look: 0, r: [-0.24, -0.42, 0.06], l: [0.24, -0.42, 0.08], fl: [0.11, 0.03, -0.30, 0.1, 1.15, 0], fr: [-0.11, 0.03, -0.32, -0.1, 1.15, 0], fm: 1 });
  const flat = pose(knees, { hip: [0, 0, 0], hipR: [0, -0.05, 0], chestR: [0.12, -0.02, 0.05], headR: [0.7, -0.1, 0.2], r: [-0.30, 0.20, 0.10], l: [0.26, -0.34, 0.08], poleR: [-0.3, 0.8, 0.2], fl: [0.13, 0, 0.02, 0.25, 0.95, 0], fr: [-0.10, 0.10, -0.12, -0.15, 1.0, 0] });
  flat.tumble = 1.50; knees.pivot = flat.pivot = 0.50; flat.sink = -0.395;
  if (T < 0.24) return blend(P, jolt, ss(0, 0.10, T));
  if (T < 1.25) return blend(jolt, knees, ss(0.24, 0.75, T));
  const S = blend(knees, flat, Math.pow(clamp((T - 1.25) / 0.62, 0, 1), 1.9)); S.fm = 1; return S;
}
export function win(f, t) {
  const T = f.winT || 0, P = idle(f, t, [0, 0]); if (!f.armed) return blend(P, pose(P, { hold: 0, hip: [0, 0, 0], chestR: [-0.1, -0.12, 0], hipR: [-0.2, 0, 0], r: [-0.22, -0.40, 0.04], l: [0.22, -0.40, 0.04] }), ss(0.2, 1, T));
  const flick = pose(P, { hip: [0, -0.04, 0], hipR: [-0.35, 0, 0], chestR: [-0.45, 0.02, 0], two: 0, g: [-0.42, -0.20, 0.16], b: norm([-0.62, -0.42, 0.62]), l: [0.20, -0.42, 0.02], poleR: [-0.3, 0, 0] });
  const cock = pose(flick, { g: [0.10, 0.02, 0.30], b: norm([0.55, 0.70, 0.25]), chestR: [0.15, 0.02, 0] });
  const stand = pose(P, { hip: [0, 0.0, 0], hipR: [-0.28, 0, 0], chestR: [-0.24, -0.04, 0], headR: [0.10, 0.04, 0], look: 0.5, two: 0, g: [-0.25, -0.34, 0.08], b: norm([-0.16, -0.90, 0.38]), l: [0.21, -0.43, 0.03], fl: [0.11, 0, 0.06, 0.2, 0, 0], fr: [-0.11, 0, -0.06, -0.35, 0, 0] });
  if (T < 0.55) return blend(P, cock, ss(0.1, 0.5, T)); if (T < 0.75) return blend(cock, flick, ss(0.55, 0.66, T)); return blend(flick, stand, ss(1.0, 1.7, T));
}
export function salute(f, t, k) {                           // before the duel: blade raised upright, then into stance
  const P = idle(f, t, [0, 0]), S = pose(P, { hip: [0, 0.0, 0], hipR: [0, 0, 0], chestR: [0, -0.03, 0], g: [-0.02, -0.10, 0.27], b: [0, 1, 0.02], e: [1, 0, 0], fl: [0.09, 0, 0.02, 0.2, 0, 0], fr: [-0.09, 0, -0.02, -0.2, 0, 0], two: f.weaponId === 'thin' ? 0 : 1, l: [0.21, -0.42, 0.02] });
  return blend(S, P, k);
}
export const spotWind = s => SPOT_RULES[s].wind;
