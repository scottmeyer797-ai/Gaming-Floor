// Recorded motion inside the fight: Scott's picks for the stance, walking, circling, the kick, being hit and falling are Mixamo recordings, everything else is posed by code.
// Both always run. This layer sits on top of the posed body and fades the recording in and out over it, so a move can start from any moment of another without a snap.
// The recordings come from moves/live.json, which is not in the repository; without it the posed versions are used.
import * as THREE from 'three';
import { carry, bend } from './rig.js'; import { rest } from './mocap.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), { clamp, lerp, smoothstep } = THREE.MathUtils, BODY = 21, SIDES = ['L', 'R'];
const near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));
let store = null;
export function motion() {
  if (store !== null) return store; const D = globalThis.MOTION; if (!D) return store = false;
  for (const S of Object.values(D.sets)) for (const C of [S.idle, S.kick, S.death, ...S.hurt, ...Object.values(S.walk), ...Object.values(S.run)]) {
    const e = (C.n - 1) * 3; C.go = [C.pos[e] - C.pos[0], C.pos[e + 2] - C.pos[2]]; C.dur = (C.n - 1) / 60; C.shift = 0;
  }
  for (const S of Object.values(D.sets)) for (const K of ['walk', 'run']) for (const k in S[K]) {       // step cycles are lined up on the moment the left foot is furthest along the way it is going
    const C = S[K][k], L = Math.hypot(...C.go) || 1, u = C.go.map(v => v / L); let best = -9; for (let i = 0; i < C.n; i++) { const x = i / (C.n - 1), d = (C.ank[i * 12] - C.pos[0] - C.go[0] * x) * u[0] + (C.ank[i * 12 + 2] - C.pos[2] - C.go[1] * x) * u[1]; if (d > best) { best = d; C.shift = x; } } C.speed = L / C.dur;
    // a foot carries weight while it is low and moves backwards under the body
    C.down = [0, 1].map(j => Array.from({ length: C.n }, (_, i) => { const N = C.n - 1, at = q => { const w = Math.floor(q / N), m = q - w * N, x = q / N; return (C.ank[(m * 4 + j) * 3] + C.go[0] * w - C.go[0] * x) * u[0] + (C.ank[(m * 4 + j) * 3 + 2] + C.go[1] * w - C.go[1] * x) * u[1]; }; return C.ank[(i * 4 + j) * 3 + 1] < D.ankle + 0.05 && (at(i + 2) - at(i - 2)) / 4 * 60 < -0.4 * C.speed; }));
  }
  return store = D;
}

export class Live {
  constructor(actor) { const D = this.D = motion(), r = this.rig = actor.rig; this.a = actor; this.S = D.sets[actor.f.weaponId === 'great' ? 'great' : 'one']; this.A = rest(r, D.bones, D.dir); this.list = []; this.pose = 1; this.ph = 0; this.t = 0; this.m = 0; this.lock = [V(), V()]; this.held = [null, null]; this.dirs = { fwd: 0, back: 0, left: 0, right: 0 }; this.fast = 0; this.i = D.bones.map(n => r.b(n)); this.hits = 0; }
  wants(f) {
    const a = f.act; if (this.a.ready < 1) return ''; if (a.name === 'dead') return 'death'; if (a.name === 'hurt') return 'hurt'; if (a.name === 'kick') return 'kick';
    return a.name === 'idle' && f.armed && !f.guard.on && !f.running && f.winT === undefined ? 'loco' : '';
  }
  // before the posed body is solved: decide what plays, and let the posed feet stand where the recorded stance has them
  plan(P, mv, dt) {
    const f = this.a.f, a = f.act, want = this.wants(f), key = want === 'loco' ? 'loco' : want ? a : null, span = { loco: 0.20, death: 0.10, hurt: 0.07, kick: 0.09, '': 0.12 }[want], S = this.S;
    if (key && !this.list.some(e => e.key === key)) this.list.push({ key, kind: want, w: 0, clip: want === 'hurt' ? S.hurt[this.hits++ % S.hurt.length] : S[want], t: 0 });
    this.pose = clamp(this.pose + (key ? -dt : dt) / span, 0, 1); for (const e of this.list) { e.w = clamp(e.w + (e.key === key ? dt : -dt) / span, 0, 1); if (e.kind !== 'loco') e.t += dt * (e.kind === 'death' ? 1.1 : 1.15); if (e.kind === 'kick' && e.key === a) e.t = a.t < a.wind ? S.kickHit * a.t / a.wind : S.kickHit + (a.t - a.wind) * 1.4; }
    this.list = this.list.filter(e => e.w > 0 || e.key === key); if (!key && this.pose >= 1) this.list = [];
    const sp = Math.hypot(...mv), ease = 1 - Math.exp(-12 * dt), sum = Math.abs(mv[0]) + Math.abs(mv[1]) || 1, kl = this.rig.kl; this.m += (smoothstep(sp, 0.35, 1.1) - this.m) * (1 - Math.exp(-(sp > 0.6 ? 16 : 11) * dt)); if (this.m < 0.004) this.m = 0;
    this.fast += (smoothstep(sp / kl, 1.5, 2.9) - this.fast) * ease; if (sp > 0.3) for (const [k, v] of [['fwd', mv[1]], ['back', -mv[1]], ['left', mv[0]], ['right', -mv[0]]]) this.dirs[k] += (Math.max(0, v) / sum - this.dirs[k]) * ease;
    let gx = 0, gz = 0, rate = 0, all = 0; for (const [K, w] of [['walk', 1 - this.fast], ['run', this.fast]]) for (const k in this.dirs) { const C = S[K][k], q = w * this.dirs[k]; all += q; gx += C.go[0] / C.dur * q; gz += C.go[1] / C.dur * q; rate += q / C.dur; }
    const pace = Math.hypot(gx, gz) * kl / (all || 1); this.t += dt; if (all > 0 && this.m > 0) this.ph = (this.ph + dt * rate / all * clamp(sp / (pace || 1), 0.5, 1.5)) % 1;
    const L = this.list.find(e => e.kind === 'loco'); if (L && want === 'loco') { const C = S.idle, i = Math.floor((this.t * 60) % (C.n - 1)); for (const [j, n] of ['fl', 'fr'].entries()) { const o = P[n], q = Q().fromArray(C.rot, (i * this.D.bones.length + this.D.bones.indexOf('foot' + SIDES[j])) * 4).normalize(), d = V(0, 0, 1).applyQuaternion(q); o[0] = C.ank[(i * 4 + j) * 3] - C.pos[0]; o[1] = 0; o[2] = C.ank[(i * 4 + j) * 3 + 2] - C.pos[2]; o[3] = Math.atan2(d.x, d.z); } }
  }
  // adds one clip to the mix. x: where in it, 0 to 1. stay: the recording's own travel is taken out, because the fight moves the fighter
  add(C, x, w, stay) {
    if (w <= 1e-4) return; const M = this.M, D = this.D, N = D.bones.length, f = clamp(x, 0, 1) * (C.n - 1), i = Math.min(C.n - 2, f | 0), k = f - i, s = w / (M.w + w), first = M.w === 0, ox = C.pos[0] + (stay ? C.go[0] * x : 0), oz = C.pos[2] + (stay ? C.go[1] * x : 0), q = Q(), r = Q(), v = V(); M.w += w;
    for (let j = 0; j < N; j++) { q.fromArray(C.rot, (i * N + j) * 4).normalize(); r.fromArray(C.rot, ((i + 1) * N + j) * 4).normalize(); q.slerp(r, k); first ? M.R[j].copy(q) : M.R[j].slerp(q, s); }
    const get = (a, n, j) => v.set(...[0, 1, 2].map(m => a[(i * n + j) * 3 + m] * (1 - k) + a[((i + 1) * n + j) * 3 + m] * k)); get(C.pos, 1, 0); v.x -= ox; v.z -= oz; first ? M.hip.copy(v) : M.hip.lerp(v, s); for (let j = 0; j < 4; j++) { get(C.ank, 4, j); v.x -= ox; v.z -= oz; first ? M.ank[j].copy(v) : M.ank[j].lerp(v, s); }
  }
  // after the posed body is solved and before hair and cloth swing
  apply(P, dt) {
    const r = this.rig, D = this.D, S = this.S, soft = w => w * w * (3 - 2 * w), pose = soft(this.pose), sum = this.list.reduce((s, e) => s + soft(e.w), 0), W = sum / (sum + pose || 1); if (W < 0.002) { this.held = [null, null]; this.lock.forEach(o => o.set(0, 0, 0)); return; }
    const M = this.M ||= { R: D.bones.map(Q), hip: V(), ank: [V(), V(), V(), V()] }; M.w = 0; let loco = 0; const m = this.m, ground = [0, 0];
    for (const e of this.list) {
      const w = soft(e.w) / sum; if (e.kind !== 'loco') { this.add(e.clip, e.t / e.clip.dur, w); continue; }
      loco = w; this.add(S.idle, (this.t / S.idle.dur) % 1, w * (1 - m)); const all = Object.values(this.dirs).reduce((s, v) => s + v, 0) || 1; for (const [K, q] of [['walk', 1 - this.fast], ['run', this.fast]]) for (const k in this.dirs) { const C = S[K][k]; const x = (this.ph + C.shift) % 1, g = q * this.dirs[k] / all; this.add(C, x, w * m * g, true); for (const j of [0, 1]) if (C.down[j][Math.round(x * (C.n - 1))]) ground[j] += g; }
    }
    const yaw = r.aimQ, kl = r.kl, b = r.b, old = this.old ||= { p: r.pos.slice(0, BODY).map(V), q: r.rot.slice(0, BODY).map(Q), s: V(), sq: Q() }; for (let i = 0; i < BODY; i++) { old.p[i].copy(r.pos[i]); old.q[i].copy(r.rot[i]); } old.s.copy(r.sword.pos); old.sq.copy(r.sword.q);
    const R = {}; D.bones.forEach((n, j) => { R[n] = M.R[j].clone().premultiply(yaw); }); const at = v => v.clone().multiplyScalar(kl).applyQuaternion(yaw).add(r.root), mixQ = (i, q) => q.clone().slerp(old.q[i], 1 - W);
    r.pos[0].lerpVectors(old.p[0], at(M.hip), W); const hipQ = R.root; r.rot[0].copy(mixQ(0, hipQ));
    for (const n of D.bones) if (n !== 'root' && !/^(thigh|shin|foot|toe)/.test(n)) { const i = b(n), q = R[n].clone().multiply(this.A[n]); if ((n === 'head' || n === 'neck') && loco > 0) q.slerp(old.q[i], 0.55 * loco); r.put(i, mixQ(i, q)); }
    SIDES.forEach((s, j) => {
      const th = b('thigh' + s), sh = b('shin' + s), ft = b('foot' + s), to = b('toe' + s), F = r.feet[j], hip = r.put(th, r.rot[0]), goal = at(M.ank[j]), lift = goal.y - D.ankle * kl, kn = V(), en = V(); goal.y = Math.max(lift, 0) + r.bind[ft].y;
      // a foot that touches down stays exactly where it landed until it lifts again
      const down = loco > 0.5 && m > 0.05 && ground[j] > 0.5, o = this.lock[j]; if (down) { if (!this.held[j]) this.held[j] = goal.clone().add(o); o.subVectors(this.held[j], goal).setY(0); const d = o.length(); if (d > 0.32 * kl) { o.setLength(0.32 * kl); this.held[j].copy(goal).add(o); } } else { this.held[j] = null; o.multiplyScalar(Math.exp(-13 * dt)); } goal.add(o);
      const own = loco * (1 - smoothstep(m, 0, 0.5)), footQ = R['foot' + s].clone(), toeQ = R['toe' + s].clone(); goal.lerp(old.p[ft], own); footQ.slerp(old.q[ft], own); toeQ.slerp(old.q[to], own);      // standing still, the feet of the posed body are used: they know how to take small correcting steps
      if (loco > 0.5 && m > 0.5) { const d = V(0, 0, 1).applyQuaternion(R['foot' + s]); F.p.set(goal.x, 0, goal.z); F.yaw = near(F.yaw, Math.atan2(d.x, d.z)); F.t = 1; F.lift = 0; F.heel = 0; F.mode = ''; r.gait.on = false; }
      const d = V(...D.dir['thigh' + s]).applyQuaternion(R['thigh' + s]), e = V(...D.dir['shin' + s]).applyQuaternion(R['shin' + s]), side = V(1, 0, 0).applyQuaternion(R['thigh' + s]), pole = V().subVectors(d, e); if (pole.length() < 0.25) pole.crossVectors(d, side).negate();
      if (W < 0.999) { const k0 = V().subVectors(old.p[sh], old.p[th]).normalize(), k1 = V().subVectors(old.p[ft], old.p[sh]).normalize(), was = V().subVectors(k0, k1); if (was.lengthSq() < 1e-4) was.set(0, 0, 1).applyQuaternion(r.rot[0]); pole.normalize().lerp(was.normalize(), 1 - W); side.lerp(V(1, 0, 0).applyQuaternion(old.q[th]), 1 - W).normalize(); goal.lerp(old.p[ft], 1 - W); footQ.slerp(old.q[ft], 1 - W); toeQ.slerp(old.q[to], 1 - W); }
      bend(hip, goal, r.thigh, r.shin, pole, kn, en); const d1 = V().subVectors(kn, hip).normalize(), d2 = V().subVectors(en, kn).normalize(), bone = (p, n) => V().subVectors(r.bind[n], r.bind[p]).normalize();
      carry(bone(th, sh), X, d1, side, r.rot[th]); r.put(sh, carry(bone(sh, ft), X, d2, side, Q())); r.put(ft, footQ); r.put(to, toeQ);
    });
    // the sword stays in the right hand; the left hand holds on as far as either body has it on the hilt
    const s = r.sword, h = b('handR'), dirR = V(0, 0, 1).applyQuaternion(R.handR), edge = V(...D.dir.handR).applyQuaternion(R.handR), rec = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(dirR, edge), dirR, edge));
    s.q.copy(old.sq).slerp(rec, W); s.dir.copy(Y).applyQuaternion(s.q); s.edge.copy(Z).applyQuaternion(s.q); s.pos.copy(r.pos[h]).add(old.s.clone().sub(old.p[h]).lerp(edge.multiplyScalar(r.handOut), W));
    const two = lerp(P.hold > 0.5 ? P.two : 0, 1 - smoothstep(M.ank[2].distanceTo(M.ank[3]), 0.22, 0.36), W); if (two > 0.01 && P.hold > 0.5) {
      const a = b('armL'), fo = b('foreL'), ha = b('handL'), J = r.J, A = V(...J.dir), F = V(...J.fdir), hinge = V().crossVectors(A, Z).normalize(), was = r.pos[ha].clone(), grip = s.pos.clone().addScaledVector(s.dir, -0.105 * Math.min(1.15, r.ka)), out = V().subVectors(grip, r.pos[a]); out.addScaledVector(s.dir, -out.dot(s.dir)).normalize();
      const goal = grip.addScaledVector(out, -r.handOut).lerp(was, 1 - two), pole = V().subVectors(r.pos[fo], r.pos[a]).sub(V().subVectors(was, r.pos[a]).multiplyScalar(0.5)), el = V(), en = V(), hand = r.rot[ha].clone(); bend(r.pos[a], goal, r.arm, r.fore, pole, el, en);
      const d1 = V().subVectors(el, r.pos[a]).normalize(), d2 = V().subVectors(en, el).normalize(), ax = V().crossVectors(d1, d2); if (ax.lengthSq() < 1e-4) ax.crossVectors(d1, pole).negate(); ax.normalize(); carry(A, hinge, d1, ax, r.rot[a]); r.put(fo, carry(F, hinge, d2, ax, Q())); r.put(ha, hand.slerp(carry(Z, F, s.dir, out, Q()), two));
    }
  }
}
