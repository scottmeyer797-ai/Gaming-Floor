// Sword swings. The rules say which spot is struck, when it lands and which kind of cut it is; this file turns that into motion.
// Every cut is one unbroken arc through the target: the hips start it, then chest, hands and blade, and the blade is fastest at the moment it lands.
import { STANCE, blend, clamp, cross, dot, idle, lerp, norm, pose, spin, ss } from './poses.js';
const { sin, cos, PI, min, max, abs, exp, pow } = Math, D = PI / 180;

// dip: how steeply the arc falls (negative = it rises). low: extra bend in the knees. follow: how far the blade carries on past the target.
export const CUTS = {
  diag:   { name: 'Falling diagonal', dip: 0.80, low: 0.00, follow: 1.00 },
  flat:   { name: 'Flat cut',         dip: 0.05, low: 0.03, follow: 1.05 },
  rise:   { name: 'Rising cut',       dip: -0.85, low: 0.05, follow: 0.92 },
  over:   { name: 'Overhead cut',     dip: 1.45, side: 0.18, low: 0.03, follow: 0.80, high: 0.12 },
  sweep:  { name: 'Low sweep',        dip: 0.34, low: 0.24, follow: 0.95 },
  spin:   { name: 'Spinning cut',     dip: 0.10, low: 0.04, follow: 1.10 },
  leap:   { name: 'Leaping cut',      dip: 1.20, low: 0.12, follow: 0.78, high: 0.12 },
  thrust: { name: 'Thrust' },
};
const SIDE = { left: 1, back: 1, lthigh: 1, head: 1, right: -1, rthigh: -1 };

export function strike(f, t, mv, tg, gait) {
  const a = f.act, W = a.wind, R = max(0.05, a.dur - W), st = STANCE[f.weaponId], heavy = f.weaponId === 'great', one = f.weaponId === 'thin', T = a.t, y = clamp((T - W) / R, 0, 1);
  const S = min(W * 0.46, (heavy ? 0.165 : one ? 0.085 : 0.115) * (1 + 0.3 * (f.tell > 1.3 ? 1 : 0)));          // length of the fast part before it lands
  const c = [0, 0.05, 0.04], rel = [0, 1, 2].map(i => tg[i] - c[i]), dist = Math.hypot(...rel), u = norm(rel), bl = f.weapon.blade * 0.66 + 0.06;
  const lunge = clamp((dist - bl - 0.46) * 0.9, 0, 0.36), ext = clamp(dist - bl - lunge * 0.8, 0.24, 0.55), stopped = a.result === 'block' || a.result === 'perfect';
  const X = { f, T, W, S, y, u, c, ext, lunge, st, stopped, heavy, one, tail: () => idle(f, t, mv, gait) };
  return a.spot === 'heart' ? thrust(X) : swing(X);
}

function swing({ f, T, W, S, y, u, c, ext, lunge, st, stopped, heavy, one, tail }) {
  const a = f.act, id = CUTS[a.cut] && a.cut !== 'thrust' ? a.cut : 'diag', C = CUTS[id], s0 = SIDE[a.spot] || 1, side = s0 * (C.side ?? 1), turnSide = s0, dip = C.dip;
  const n0 = norm([sin(dip), side * cos(dip), 0]), n = norm(n0.map((v, i) => v - u[i] * dot(n0, u)));
  // angles round the arc: 0 = pointing at the target. The speed at the landing carries over into the follow-through, so nothing stops or jumps.
  const g0 = (s0 < 0 ? -62 : -80) * D, b0 = (heavy ? -160 : one ? -132 : -150) * D, pre = clamp(T / (W - S), 0, 1), far = C.follow * (a.result === 'hit' ? 0.94 : 1.06);
  const arc = (from, p, to) => x => {
    if (x < W - S) return from * (0.93 + 0.09 * ss(0, 1, x / (W - S)));
    if (x < W) return from * 1.02 * (1 - pow((x - W + S) / S, p));
    const v = -from * 1.02 * p / S, A = to * D * far; return A * (1 - exp(-(x - W) * v / A));
  };
  const ga = arc(g0, 1.35, 68), ba = arc(b0, 2.3, heavy ? 146 : 132);
  let g = ga(T), b = ba(T), go = T < W - S ? 0 : T < W ? (T - W + S) / S : 1, rad = lerp(0.31 + (C.high || 0), ext, ss(0.1, 1, go)); const gb = ga(T + 0.02), gh = ga(T + 0.05);
  let bodyG = gb, hipG = gh;
  if (T >= W) {
    if (stopped) { const r = exp(-y * 3.4) * sin(min(1, y * 7) * PI / 2); g = -24 * r * D; b = -48 * r * D; rad = lerp(ext, 0.33, min(1, y * 4)); go = 1 - y * 0.6; bodyG = g; hipG = g * 0.4; }
    else rad = lerp(ext, 0.35, 1 - exp(-y * 6));
  }
  const gd = spin(u, n, g), bd = spin(u, n, b), tw = n[1] * sin(bodyG), hw = n[1] * sin(hipG), pi = n[0] * sin(bodyG), low = clamp(-u[1], 0, 1), load = (1 - go) * pre;
  const P = pose(st, {
    g: [0, 1, 2].map(i => c[i] + gd[i] * rad), b: bd, e: cross(n, bd), two: one ? 0 : 1, look: 1,
    chestR: [0.98 * tw + 0.10 * go * side, 0.08 + 0.44 * max(-0.6, pi) + 0.30 * low * go + 0.12 * go, -0.16 * n[1] * go + 0.10 * side * load],
    hipR: [0.66 * hw + (s0 < 0 ? 0.16 : -0.16) * (1 - go), 0.10 * go + 0.1 * low, -0.05 * side * load],
    hip: [-0.035 * side * load, -0.06 - 0.05 * load - (0.08 + C.low) * go - 0.14 * low * go, lunge * go + 0.06 * go - 0.09 * load],
    l: [0.30, -0.02 - 0.10 * go, -0.20 + 0.1 * (1 - go)], poleL: [0.3, 0, -0.4],
  });
  // the foot under the swinging side steps through and lands just before the blade does
  const lead = one || s0 > 0 ? 1 : 0, reach = (one ? 0.44 : 0.34) + lunge * 0.8 + (heavy ? 0.05 : 0);
  if (id !== 'spin' && id !== 'leap' || T >= W) {
    if (T > W - S - 0.13) { if (lead) { P.fr = [-0.10, 0, reach, one ? 0.05 : -0.05, 0, 0]; if (!one) P.fl = [0.13, 0, -0.26, 0.62, 0, 0]; } else { P.fl = [0.10, 0, reach, 0.05, 0, 0]; P.fr = [-0.13, 0, -0.27, -0.7, 0, 0]; } }
    P.step = [[lead, max(0, W - S - 0.12), W - 0.012, T, 1]]; P.quick = 0.62;
  }
  if (id === 'spin' && T < W) {                             // once round on the front foot, eyes back on the target first
    const x = clamp((T - 0.06 * W) / (0.94 * W), 0, 1), h = sin(PI * x); P.turn = turnSide * 2 * PI * x * x * (2.2 - 1.2 * x); P.fm = x > 0.04 ? 1 : 0; P.hip[1] -= 0.05 * h; P.chestR[2] -= 0.12 * h * turnSide;
    const wideFoot = lerp(-0.24, reach, ss(0.35, 1, x)); P.fl = [0.09, 0.02 * h, lead ? lerp(0.16, -0.22, ss(0.4, 1, x)) : lerp(0.16, reach, ss(0.4, 1, x)), 0.2, 0.35 * h, 0]; P.fr = [-0.12, 0.11 * h, lead ? wideFoot : -0.24, -0.2, 0.45 * h, 0];
  }
  if (id === 'leap' && T < W) {                             // off the back foot, body arched like a bow, then folding over the blade
    const x = clamp((T - 0.10 * W) / (0.90 * W), 0, 1), h = pow(sin(PI * pow(x, 0.85)), 0.8), air = ss(0.02, 0.16, x);
    P.hip[1] += 0.55 * h - 0.10 * (1 - air); P.chestR[1] -= 0.34 * h * (1 - go); P.hipR[1] -= 0.16 * h; P.fm = 1;
    P.fl = [0.11, 0.30 * h, lerp(0.10, lead ? -0.24 : reach, ss(0.5, 1, x)), 0.2, 0.75 * h, 0]; P.fr = [-0.12, 0.52 * h, lerp(-0.34, lead ? reach : -0.27, ss(0.45, 1, x)), -0.2, 1.1 * h, 0];
  }
  if (id === 'leap' && T >= W) P.hip[1] -= 0.10 * (1 - y);
  return y > 0.40 ? blend(P, tail(), ss(0.40, 1, y)) : P;
}

function thrust({ T, W, S, y, u, c, ext, lunge, st, stopped, one, tail }) {
  const pre = clamp(T / (W - S), 0, 1), back = one ? [-0.24, 0.02, 0.0] : [-0.21, 0.12, 0.03];
  let go; if (T < W - S) go = -0.14 * ss(0, 1, pre); else if (T < W) go = lerp(-0.14, 1, pow((T - W + S) / S, 1.7)); else if (stopped) go = 1 - 0.75 * sin(min(1, y * 3) * PI / 2); else go = y < 0.30 ? 1 + 0.10 * sin(min(1, y / 0.16) * PI / 2) : 1.10 - ss(0.30, 0.85, y);
  const hit = [0, 1, 2].map(i => c[i] + u[i] * (ext + 0.04)), k = clamp(go, 0, 1), kb = T < W ? clamp(go + 0.25 * ss(W - S - 0.05, W, T), 0, 1) : k, up = 1 - k, load = up * pre;
  const bd = norm([u[0] + 0.10 * up, u[1] - 0.06 * up, u[2]]), P = pose(st, {
    g: [0, 1, 2].map(i => lerp(back[i], hit[i], go)), b: bd, e: [0.25, 1, 0], two: one ? 0 : 1, chestR: [lerp(-0.95, one ? 0.80 : 0.12, kb), 0.04 + 0.28 * k, 0], hipR: [lerp(-0.62, one ? 0.6 : 0.05, kb), 0.10 * k, 0],
    hip: [0, -0.09 - 0.03 * load - 0.14 * k, -0.10 * load + (lunge + 0.12) * k], l: [0.28, 0.02, lerp(0.22, -0.34, k)], poleL: [0.3, 0.1, -0.2], poleR: [-0.5, 0.5, 0], look: 1,
  });
  if (stopped && T >= W) { const r = exp(-y * 4) * sin(min(1, y * 6) * PI / 2); P.b = norm([P.b[0] + 0.55 * r, P.b[1] + 0.75 * r, P.b[2]]); P.g[1] += 0.10 * r; }
  if (T > W - S - 0.13) { if (one) P.fr = [-0.05, 0, 0.52 + lunge, 0, 0, 0]; else { P.fr = [-0.09, 0, 0.44 + lunge * 0.9, -0.05, 0, 0]; P.fl = [0.12, 0, -0.30, 0.6, 0, 0]; } }
  P.step = [[1, max(0, W - S - 0.12), W - 0.012, T, 1]]; P.quick = 0.6;
  return y > 0.45 ? blend(P, tail(), ss(0.45, 1, y)) : P;
}
