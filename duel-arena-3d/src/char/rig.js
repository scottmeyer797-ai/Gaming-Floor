// Moves a fighter's bones. A pose says where the sword, feet, hips and chest should be;
// this file bends arms and legs to match and lets hair and cloth swing behind.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const m4 = new THREE.Matrix4(), t1 = V(), t2 = V(), t3 = V(), t4 = V(), q1 = Q(), q2 = Q(), e1 = new THREE.Euler(0, 0, 0, 'YXZ');
export const euler = (out, r) => out.setFromEuler(e1.set(r[1], r[0], r[2]));        // [yaw, pitch, roll]
// rotation that carries the frame (a,b) onto (a2,b2); b only has to be roughly right
const frame = (() => { const x = V(), y = V(), z = V(); return (a, b, out) => { x.copy(a).normalize(); z.crossVectors(x, b).normalize(); y.crossVectors(z, x); return out.setFromRotationMatrix(m4.makeBasis(x, y, z)); }; })();
function carry(a, b, a2, b2, out) { frame(a, b, q1).invert(); return frame(a2, b2, out).multiply(q1); }
// where the elbow or knee goes; also returns the hinge axis
function bend(root, goal, la, lb, pole, mid, end) {
  t1.subVectors(goal, root); let d = t1.length(); const m = (la + lb) * 0.9985; t1.divideScalar(d || 1);
  d = clamp(d, Math.abs(la - lb) + 0.01, m); end.copy(root).addScaledVector(t1, d);
  const c = (la * la + d * d - lb * lb) / (2 * la * d), s = Math.sqrt(Math.max(0, 1 - c * c));
  t2.copy(pole).addScaledVector(t1, -pole.dot(t1)); if (t2.lengthSq() < 1e-6) t2.copy(Y); t2.normalize();
  mid.copy(root).addScaledVector(t1, la * c).addScaledVector(t2, la * s);
}

export class Rig {
  constructor(model) {
    this.model = model; const m = model.meta, J = m.joints, B = m.build; this.J = J; this.B = B;
    this.n = m.bones.length; this.index = {}; m.bones.forEach((b, i) => this.index[b.name] = i);
    this.bind = m.bones.map(b => V(...b.pos)); this.parent = m.bones.map(b => b.parent);
    this.pos = m.bones.map(b => V(...b.pos)); this.rot = m.bones.map(() => Q());
    this.arm = Math.hypot(...[0, 1, 2].map(i => J.elbow[i] - J.arm[i])); this.fore = Math.hypot(...[0, 1, 2].map(i => J.wrist[i] - J.elbow[i]));
    this.thigh = Math.hypot(...[0, 1, 2].map(i => J.knee[i] - J.thigh[i])); this.shin = Math.hypot(...[0, 1, 2].map(i => J.ankle[i] - J.knee[i]));
    this.ka = (this.arm + this.fore) / 0.5012; this.kl = B.y.hip / 0.955; this.handOut = 0.075 * B.hand;
    this.shoulderY = B.y.shoulder; this.root = V(); this.rootQ = Q(); this.yaw = 0;
    this.sword = { pos: V(), dir: V(0, 1, 0), edge: V(0, 0, 1), q: Q() };
    this.feet = [1, -1].map(s => ({ s, p: V(s * 0.1, 0, 0), yaw: 0, from: V(), to: V(), y0: 0, y1: 0, t: 1, dur: 0.2, lift: 0, high: 0.07 }));
    this.kneel = [0, 0]; this.last = V(); this.vel = V(); this.tumbleQ = Q();
    this.initSprings(m.chains); this.wind = V(0.5, 0, 0.15); this.time = Math.random() * 9; this.first = true;
    this.b = n => this.index[n];
    this.gripMode = 1;
  }
  world(v, out) { return out.set(v[0], v[1], v[2]).applyQuaternion(this.rootQ).add(this.root); }
  dirW(v, out) { return out.set(v[0], v[1], v[2]).applyQuaternion(this.rootQ); }
  // place a bone from its parent, with a given world rotation
  put(i, q) {
    const p = this.parent[i];
    if (p >= 0) this.pos[i].copy(this.bind[i]).sub(this.bind[p]).applyQuaternion(this.rot[p]).add(this.pos[p]);
    this.rot[i].copy(q); return this.pos[i];
  }

  solve(P, x, z, yaw, dt, foe) {
    const b = this.b, { ka, kl } = this; this.time += dt;
    this.root.set(x, 0, z); this.yaw = yaw; this.rootQ.setFromAxisAngle(Y, yaw);
    if (dt > 0) { this.vel.lerp(t3.subVectors(this.root, this.last).divideScalar(dt).clampLength(0, 9), 1 - Math.exp(-14 * dt)); } this.last.copy(this.root);
    if (this.first) { this.first = false; this.vel.set(0, 0, 0); for (const [i, f] of this.feet.entries()) { this.world([P[i ? 'fr' : 'fl'][0] * kl, 0, P[i ? 'fr' : 'fl'][2] * kl], f.p); f.yaw = yaw; } this.settle = true; }
    this.walk(P, dt);
    // hips: drop until both feet can be reached
    const hipQ = euler(Q(), P.hipR).premultiply(this.rootQ), chestQ = euler(Q(), P.chestR).premultiply(this.rootQ), hips = this.pos[0];
    this.world([P.hip[0] * kl, (0.955 + P.hip[1]) * kl + this.bob, P.hip[2] * kl], hips);
    const legMax = (this.thigh + this.shin) * 0.992, ankles = this.feet.map((f, i) => this.ankleGoal(f, P, i));
    if (P.fm < 0.5) for (const [i, a] of ankles.entries()) {
      t1.copy(this.bind[b(i ? 'thighR' : 'thighL')]).sub(this.bind[0]).applyQuaternion(hipQ).add(hips);
      const flat = Math.hypot(t1.x - a.x, t1.z - a.z), up = Math.sqrt(Math.max(0.02, legMax * legMax - flat * flat)), over = t1.y - a.y - up;
      if (over > 0) hips.y -= over;
    }
    this.rot[0].copy(hipQ);
    q2.copy(hipQ).slerp(chestQ, 0.45); this.put(b('spine'), q2); this.put(b('chest'), chestQ);
    this.arms(P, chestQ);
    // head: looks at the opponent, limited by the neck
    const headQ = Q().copy(chestQ);
    if (foe && P.look > 0) {
      const c = this.pos[b('neck')].copy(this.bind[b('neck')]).sub(this.bind[b('chest')]).applyQuaternion(chestQ).add(this.pos[b('chest')]);
      t1.subVectors(foe, c); const y = Math.atan2(t1.x, t1.z), p = -Math.atan2(t1.y - 0.08 * kl, Math.hypot(t1.x, t1.z));
      e1.setFromQuaternion(chestQ, 'YXZ'); const dy = clamp(Math.atan2(Math.sin(y - e1.y), Math.cos(y - e1.y)), -1.25, 1.25), look = q1.setFromEuler(e1.set(clamp(p, -0.7, 0.7), e1.y + dy, e1.z * 0.25, 'YXZ'));
      headQ.slerp(look, P.look);
    }
    headQ.multiply(euler(q2, P.headR));
    q2.copy(chestQ).slerp(headQ, 0.5); this.put(b('neck'), q2); this.put(b('head'), headQ);
    this.legs(P, ankles, hipQ);
    if (Math.abs(P.tumble) > 1e-3 || Math.abs(P.lay) > 1e-3) this.turnOver(P);
    this.springs(dt);
    this.write();
  }

  arms(P, chestQ) {
    const b = this.b, { ka } = this, s = this.sword;
    // everything the arms do is measured from a point between the shoulders of the standing fighter
    const base = [P.hip[0] * this.kl * 0.6, this.shoulderY - 0.1 * ka + P.hip[1] * this.kl * 0.92, P.hip[2] * this.kl];
    const local = (v, out) => this.world([base[0] + v[0] * ka, base[1] + v[1] * ka, base[2] + v[2] * ka], out);
    local(P.g, s.pos); this.dirW(P.b, s.dir).normalize(); this.dirW(P.e, s.edge); s.edge.addScaledVector(s.dir, -s.edge.dot(s.dir)).normalize();
    const place = (side, wristGoal) => {                   // collar bone lifts towards a raised hand
      const c = b('clav' + side), a = b('arm' + side), sg = side === 'L' ? 1 : -1;
      this.put(c, chestQ); const sh = this.put(a, chestQ);
      t3.subVectors(wristGoal, sh).applyQuaternion(q1.copy(chestQ).invert()); const up = clamp((t3.y + 0.12) * 0.9, -0.12, 0.5), fw = clamp(t3.z * 0.5, -0.2, 0.32), inn = clamp(-t3.x * sg * 0.35, -0.1, 0.2);
      q1.setFromEuler(e1.set(0, -sg * (fw + inn), sg * up, 'YXZ')); q2.copy(chestQ).multiply(q1); this.put(c, q2); return this.put(a, q2);
    };
    const wrist = V(), fwd = V(), handAxis = V();
    const hold = (side, grip) => {                         // wrist position for a hand closed round the hilt
      const sh = this.pos[b('arm' + side)]; fwd.subVectors(grip, sh); fwd.addScaledVector(s.dir, -fwd.dot(s.dir)).normalize();
      return wrist.copy(grip).addScaledVector(fwd, -this.handOut);
    };
    const limb = (side, goal, pole, handDir, axis) => {
      const sg = side === 'L' ? 1 : -1, a = b('arm' + side), f = b('fore' + side), h = b('hand' + side), sh = this.pos[a], el = V(), en = V();
      bend(sh, goal, this.arm, this.fore, pole, el, en);
      const D = t4.set(this.J.dir[0] * sg, this.J.dir[1], this.J.dir[2]).clone(), F = V(this.J.fdir[0] * sg, this.J.fdir[1], this.J.fdir[2]), hinge = V().crossVectors(D, Z).normalize();
      const d1 = V().subVectors(el, sh).normalize(), d2 = V().subVectors(en, el).normalize(), h2 = V().crossVectors(d1, d2);
      if (h2.lengthSq() < 1e-5) h2.crossVectors(d1, pole).negate(); h2.normalize();
      // the elbow folds the forearm towards the front in the sculpted pose
      carry(D, hinge, d1, h2, this.rot[a]); this.put(f, carry(F, hinge, d2, h2, Q()));
      const hq = Q(); if (axis) carry(Z, F, axis, handDir, hq); else hq.copy(this.rot[f]);
      const tw = this.rot[f].clone().slerp(carry(F, Z, d2, axis || t3.copy(Z).applyQuaternion(this.rot[f]), q2), 0.55); this.rot[f].copy(tw);
      this.put(h, hq);
    };
    const pole = (side, extra) => { const sg = side === 'L' ? 1 : -1; return t4.set(sg * (0.55 + (extra?.[0] || 0)), -0.75 + (extra?.[1] || 0), -0.25 + (extra?.[2] || 0)).applyQuaternion(chestQ).clone(); };
    // right hand leads the sword. If it cannot reach, the sword comes to the hand.
    const free = V();
    if (P.hold > 0.5) {
      place('R', s.pos); hold('R', s.pos); const sh = this.pos[b('armR')], max = (this.arm + this.fore) * 0.985, d = wrist.distanceTo(sh);
      if (d > max) { t3.subVectors(sh, wrist).multiplyScalar((d - max) / d); s.pos.add(t3); wrist.add(t3); }
      limb('R', wrist.clone(), pole('R', P.poleR), fwd.clone(), s.dir);
    } else { local(P.r, free); place('R', free); limb('R', free.clone(), pole('R', P.poleR), null, null); }
    const gap = 0.105 * Math.min(1.15, ka) * (P.two > 0.5 ? 1 : 0);
    if (P.two > 0.02) {
      const lg = V().copy(s.pos).addScaledVector(s.dir, -0.105 * Math.min(1.15, ka)); place('L', lg); hold('L', lg); const goal = wrist.clone(), hd = fwd.clone();
      if (P.two < 0.98) { local(P.l, free); goal.lerp(free, 1 - P.two); }
      limb('L', goal, pole('L', P.poleL), hd, P.two > 0.5 ? s.dir : null);
    } else { local(P.l, free); place('L', free); limb('L', free.clone(), pole('L', P.poleL), null, null); }
    s.q.setFromRotationMatrix(m4.makeBasis(t1.crossVectors(s.dir, s.edge), s.dir, s.edge));
  }

  // ---- feet: planted until the body has moved too far away, then a step
  walk(P, dt) {
    const speed = Math.hypot(this.vel.x, this.vel.z), kl = this.kl, run = clamp((speed - 3.4) / 2, 0, 1); this.speed = speed;
    this.step = (this.step || 0) + dt;
    const want = this.feet.map((f, i) => {
      const o = i ? P.fr : P.fl, w = this.world([o[0] * kl * (1 - 0.35 * run), 0, o[2] * kl * (1 - 0.8 * run)], V()); return { w, yaw: this.yaw + o[3] * (1 - run), o };
    });
    if (P.fm > 0.5) { for (const [i, f] of this.feet.entries()) { f.p.copy(want[i].w); f.p.y = 0; f.yaw = want[i].yaw; f.t = 1; f.lift = 0; } this.bob = 0; return; }
    const stride = 0.17 + speed * 0.055 + run * 0.16, dur = clamp(0.25 - speed * 0.016, 0.15, 0.25) * (P.quick || 1);
    let worst = -1, far = stride * kl * (P.quick ? 0.6 : 1);
    this.feet.forEach((f, i) => {
      if (Math.hypot(want[i].w.x - f.p.x, want[i].w.z - f.p.z) > 1.25 * kl) { f.p.copy(want[i].w); f.yaw = want[i].yaw; f.t = 1; f.lift = 0; }   // left behind: catch up at once
      if (want[i].o[1] > 0.03) { f.p.lerp(want[i].w, 1 - Math.exp(-34 * dt)); f.p.y = 0; f.yaw = want[i].yaw; f.t = 1; f.lift = 0; return; }                            // a lifted (kicking) foot follows the pose
      if (f.t < 1) return; const other = this.feet[1 - i]; if (other.t < (run > 0.3 ? 0.62 : 0.86)) return;
      t3.copy(want[i].w).addScaledVector(this.vel, dur * 0.35); const e = Math.hypot(t3.x - f.p.x, t3.z - f.p.z) + Math.abs(Math.atan2(Math.sin(want[i].yaw - f.yaw), Math.cos(want[i].yaw - f.yaw))) * 0.22;
      if (e > far) { far = e; worst = i; }
    });
    if (worst >= 0) { const f = this.feet[worst]; f.from.copy(f.p); f.y0 = f.yaw; f.t = 0; f.dur = dur; f.high = (0.045 + speed * 0.014 + run * 0.07) * kl; }
    this.landed = null;
    this.feet.forEach((f, i) => {
      if (f.t >= 1) return; f.t = Math.min(1, f.t + dt / f.dur);
      f.to.copy(want[i].w).addScaledVector(this.vel, f.dur * (1 - f.t) + dur * 0.55); const k = f.t * f.t * (3 - 2 * f.t);
      f.p.lerpVectors(f.from, f.to, k); f.lift = Math.sin(Math.PI * f.t) * f.high; f.yaw = f.y0 + Math.atan2(Math.sin(want[i].yaw - f.y0), Math.cos(want[i].yaw - f.y0)) * k; f.p.y = 0;
      if (f.t >= 1) { f.lift = 0; this.landed = f; }
    });
    const swing = Math.max(...this.feet.map(f => f.t < 1 ? Math.sin(Math.PI * f.t) : 0)); this.bob = (swing - 0.5) * clamp(speed * 0.008, 0, 0.035);
  }
  ankleGoal(f, P, i) {
    const o = i ? P.fr : P.fl, kl = this.kl, a = this.bind[this.b(i ? 'footR' : 'footL')], up = a.y + f.lift + (o[1] || 0) * kl;
    const pitch = (o[4] || 0) + (f.t < 1 ? 0.75 * Math.sin(Math.PI * Math.min(1, f.t * 1.25)) * clamp((this.speed || 0) * 0.25, 0.15, 1) : 0); f.pitch = pitch;
    const heel = Math.sin(clamp(pitch, 0, 1.2)) * 0.13 * kl;
    return V(f.p.x, up + (o[1] ? 0 : heel), f.p.z);
  }
  legs(P, ankles, hipQ) {
    const b = this.b; e1.setFromQuaternion(hipQ, 'YXZ'); const hy = e1.y;
    ['L', 'R'].forEach((side, i) => {
      const f = this.feet[i], th = b('thigh' + side), sh = b('shin' + side), ft = b('foot' + side), to = b('toe' + side), hip = this.put(th, hipQ), kn = V(), en = V(), o = i ? P.fr : P.fl;
      const ky = hy + Math.atan2(Math.sin(f.yaw - hy), Math.cos(f.yaw - hy)) * 0.62 + (o[5] || 0) * f.s, pole = V(Math.sin(ky), 0.12, Math.cos(ky));
      bend(hip, ankles[i], this.thigh, this.shin, pole, kn, en);
      const d1 = V().subVectors(kn, hip).normalize(), d2 = V().subVectors(en, kn).normalize(), side3 = V().crossVectors(pole, d1).normalize();
      carry(t3.copy(this.bind[sh]).sub(this.bind[th]).normalize().clone(), X, d1, side3, this.rot[th]);
      this.put(sh, carry(t3.copy(this.bind[ft]).sub(this.bind[sh]).normalize().clone(), X, d2, side3, Q()));
      const fq = Q().setFromEuler(e1.set(f.pitch, f.yaw, 0, 'YXZ')); this.put(ft, fq);
      const tq = Q().setFromEuler(e1.set(f.pitch > 0 && !(o[1] > 0.05) ? f.pitch * 0.15 : f.pitch * 0.6, f.yaw, 0, 'YXZ')); this.put(to, tq);
    });
  }
  // rolls and falls turn the whole body around a point near the hips
  turnOver(P) {
    const c = this.world([0, P.pivot * this.kl, 0], V()), ax = this.dirW([1, 0, 0], V()), az = this.dirW([0, 0, 1], V());
    const q = Q().setFromAxisAngle(ax, P.tumble).multiply(Q().setFromAxisAngle(az, P.lay));
    for (let i = 0; i < 21; i++) { this.pos[i].sub(c).applyQuaternion(q).add(c); this.pos[i].y += P.sink * this.kl; this.rot[i].premultiply(q); }
    const s = this.sword; s.pos.sub(c).applyQuaternion(q).add(c); s.pos.y += P.sink * this.kl; s.q.premultiply(q); s.dir.applyQuaternion(q); s.edge.applyQuaternion(q);
  }

  // ---- hair, scarf, coat: each bone chases its resting direction with a little delay
  initSprings(chains) {
    const kind = { hair: { stiff: 34, drag: 0.30, fall: 0.6, wind: 0.5 }, cloth: { stiff: 13, drag: 0.24, fall: 4.6, wind: 0.8, most: 0.95 }, ribbon: { stiff: 5.5, drag: 0.13, fall: 2.6, wind: 2.6 }, tail: { stiff: 10, drag: 0.16, fall: 4.5, wind: 1.1 } };
    this.chains = chains.map(c => {
      const k = { ...kind[c.kind || 'hair'], ...c }; const links = c.bones.map((id, i) => {
        const end = i + 1 < c.bones.length ? this.bind[c.bones[i + 1]] : V(...c.end), rest = V().subVectors(end, this.bind[id]);
        return { id, rest, len: rest.length(), cur: end.clone(), prev: end.clone() };
      }); return { ...k, links };
    });
  }
  springs(dt) {
    const h = Math.min(dt, 1 / 30), b = this.b, balls = this.balls ||= this.makeBalls(), gust = 0.55 + 0.45 * Math.sin(this.time * 1.7) * Math.sin(this.time * 0.63 + 1) + 0.25 * Math.sin(this.time * 5.1);
    for (const ball of balls) ball.w.copy(ball.o).applyQuaternion(this.rot[ball.b]).add(this.pos[ball.b]);
    for (const c of this.chains) for (const [i, l] of c.links.entries()) {
      const p = this.parent[l.id], head = this.pos[l.id].copy(this.bind[l.id]).sub(this.bind[p]).applyQuaternion(this.rot[p]).add(this.pos[p]);
      const rest = t1.copy(l.rest).applyQuaternion(this.rot[p]);
      if (this.settle || dt > 0.2 || l.cur.distanceToSquared(head) > 4) { l.cur.copy(head).add(rest); l.prev.copy(l.cur); }
      if (h > 0) {
        t2.copy(l.cur); const k = Math.pow(1 - c.drag, h * 60);
        l.cur.x += (l.cur.x - l.prev.x) * k + rest.x / l.len * c.stiff * h * h * 1.6 + this.wind.x * c.wind * gust * h * h * 6;
        l.cur.y += (l.cur.y - l.prev.y) * k + rest.y / l.len * c.stiff * h * h * 1.6 - c.fall * h * h;
        l.cur.z += (l.cur.z - l.prev.z) * k + rest.z / l.len * c.stiff * h * h * 1.6 + this.wind.z * c.wind * gust * h * h * 6;
        l.prev.copy(t2);
      }
      const fix = () => {
        l.cur.sub(head).setLength(l.len);
        if (c.most) { const a = t4.copy(rest).normalize(), k = l.cur.dot(a) / l.len, m = Math.cos(c.most); if (k < m) { l.cur.addScaledVector(a, -k * l.len); const s = l.cur.length() || 1; l.cur.multiplyScalar(Math.sin(c.most) * l.len / s).addScaledVector(a, m * l.len); } }   // cloth only lifts so far
        l.cur.add(head);
      }; fix();
      if (c.kind !== 'hair') { for (const B of balls) if (B.for[c.kind]) { t3.subVectors(l.cur, B.w); const d = t3.length(), r = B.r + 0.02; if (d < r) l.cur.copy(B.w).addScaledVector(t3, r / (d || 1)); } if (l.cur.y < 0.03) l.cur.y = 0.03; fix(); }
      q1.setFromUnitVectors(t1.copy(l.rest).applyQuaternion(this.rot[p]).normalize(), t3.subVectors(l.cur, head).normalize());
      this.rot[l.id].copy(q1).multiply(this.rot[p]);
    }
    this.settle = false;
  }
  makeBalls() {
    const b = this.b, B = this.B, k = B.thick || 1, L = [], leg = { cloth: 1, ribbon: 1, tail: 1 }, back = { ribbon: 1, tail: 1, cloth: 0 };
    for (const s of ['L', 'R']) {
      const d = V().subVectors(this.bind[b('shin' + s)], this.bind[b('thigh' + s)]), c = V().subVectors(this.bind[b('foot' + s)], this.bind[b('shin' + s)]);
      for (const t of [0.15, 0.4, 0.65, 0.9]) L.push({ b: b('thigh' + s), o: d.clone().multiplyScalar(t), r: (0.120 - t * 0.022) * k, for: leg }); for (const t of [0.2, 0.5]) L.push({ b: b('shin' + s), o: c.clone().multiplyScalar(t), r: 0.08 * k, for: leg });
    }
    L.push({ b: 0, o: V(0, 0, 0), r: 0.15 * k, for: leg }, { b: b('spine'), o: V(0, 0.05, 0), r: 0.125 * k, for: back }, { b: b('chest'), o: V(0, 0.08, -0.01), r: 0.14 * k, for: back }, { b: b('chest'), o: V(0.07 * k, 0.12, -0.03), r: 0.12 * k, for: back }, { b: b('chest'), o: V(-0.07 * k, 0.12, -0.03), r: 0.12 * k, for: back });
    return L.map(x => ({ ...x, w: V() }));
  }

  write() {
    const M = this.model, inv = this.rootQ.clone().invert(); M.root.position.copy(this.root); M.root.quaternion.copy(this.rootQ);
    for (let i = 0; i < this.n; i++) { const p = this.parent[i], bone = M.bones[i]; if (p < 0) { bone.quaternion.copy(inv).multiply(this.rot[i]); bone.position.copy(this.pos[i]).sub(this.root).applyQuaternion(inv); } else bone.quaternion.copy(q1.copy(this.rot[p]).invert().multiply(this.rot[i])); }
    const h = this.b('head'), c = M.meta.headCenter; M.u.uHeadPos.value.set(c[0], c[1], c[2]).sub(this.bind[h]).applyQuaternion(this.rot[h]).add(this.pos[h]);
    M.u.uHeadInv.value.setFromMatrix4(m4.makeRotationFromQuaternion(q1.copy(this.rot[h]).invert()));
  }
  // where a weak spot is right now
  spot(name, out = V()) {
    const B = this.B, w = B.shoulder / 0.172, k = B.thick || 1, S = { head: ['head', 0, 0.12 * (this.model.meta.headR / 0.11), 0.10], heart: ['chest', 0.035 * w, 0.10 * this.ka, 0.125 * k], left: ['chest', 0.125 * w, -0.015, 0.05 * k], right: ['chest', -0.125 * w, -0.015, 0.05 * k], back: ['chest', 0, 0.08, -0.13 * k] }[name];
    if (S) { const i = this.b(S[0]); return out.set(S[1], S[2], S[3]).applyQuaternion(this.rot[i]).add(this.pos[i]); }
    const s = name === 'lthigh' ? 'L' : 'R', a = this.pos[this.b('thigh' + s)], c = this.pos[this.b('shin' + s)]; out.lerpVectors(a, c, 0.45); t1.set(0, 0, 0.09 * k).applyQuaternion(this.rot[this.b('thigh' + s)]); return out.add(t1);
  }
}
