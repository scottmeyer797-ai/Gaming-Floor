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
export function carry(a, b, a2, b2, out) { frame(a, b, q1).invert(); return frame(a2, b2, out).multiply(q1); }
// where the elbow or knee goes; also returns the hinge axis
export function bend(root, goal, la, lb, pole, mid, end) {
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
    this.shoulderY = B.y.shoulder; this.root = V(); this.rootQ = Q(); this.aimQ = Q(); this.yaw = 0; this.bob = 0; this.moved = V(); this.gait = { w: 0, run: 0, c: 0, s: 0, c2: 0, shuf: 0, ph: 0, lag: 0.5 };
    this.sword = { pos: V(), dir: V(0, 1, 0), edge: V(0, 0, 1), q: Q() }; this.off = { pos: V(), dir: V(0, 1, 0), edge: V(0, 0, 1), q: Q() };
    this.feet = [1, -1].map(s => ({ s, p: V(s * 0.1, 0, 0), yaw: 0, from: V(), to: V(), y0: 0, y1: 0, t: 1, dur: 0.2, lift: 0, high: 0.07, heel: 0, pitch: 0, mode: '' }));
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
    this.moved.set(x - this.root.x, 0, z - this.root.z); if (this.first) this.moved.set(0, 0, 0); this.root.set(x, 0, z); this.yaw = yaw; this.aimQ.setFromAxisAngle(Y, yaw); this.yaw = yaw += P.turn || 0; this.rootQ.setFromAxisAngle(Y, yaw);
    if (dt > 0) { this.vel.lerp(t3.subVectors(this.root, this.last).divideScalar(dt).clampLength(0, 9), 1 - Math.exp(-14 * dt)); } this.last.copy(this.root);
    if (this.first) { this.first = false; this.vel.set(0, 0, 0); for (const [i, f] of this.feet.entries()) { this.world([P[i ? 'fr' : 'fl'][0] * kl, 0, P[i ? 'fr' : 'fl'][2] * kl], f.p); f.yaw = yaw; } this.settle = true; }
    this.walk(P, dt);
    // hips: drop until both feet can be reached
    const hipQ = euler(Q(), P.hipR).premultiply(this.rootQ), chestQ = euler(Q(), P.chestR).premultiply(this.rootQ), hips = this.pos[0];
    this.world([P.hip[0] * kl, (0.955 + P.hip[1]) * kl + this.bob, P.hip[2] * kl], hips);
    // the hips may sink a little to reach a far foot; past that the back foot rises onto its toes and is drawn along, as in a real lunge
    const legMax = (this.thigh + this.shin) * 0.992, ankles = this.feet.map((f, i) => this.ankleGoal(f, P, i)); let sink = 0;
    const roots = ['thighL', 'thighR'].map(n => V().copy(this.bind[b(n)]).sub(this.bind[0]).applyQuaternion(hipQ).add(hips));
    if (P.fm < 0.5) {
      for (const [i, a] of ankles.entries()) {
        const f = this.feet[i], h = roots[i], back = (h.x - a.x) * Math.sin(yaw) + (h.z - a.z) * Math.cos(yaw), want = f.t >= 1 ? clamp((back - 0.30 * kl) / (0.38 * kl), 0, 1) * 0.95 : 0;
        f.heel += (want - f.heel) * (1 - Math.exp(-26 * dt)); if (f.heel > 0.01) { f.pitch = Math.max(f.pitch, f.heel); a.y = this.bind[b(i ? 'footR' : 'footL')].y + f.lift + Math.sin(f.pitch) * 0.13 * kl; }
        const flat = Math.hypot(h.x - a.x, h.z - a.z), up = Math.sqrt(Math.max(0.02, legMax * legMax - flat * flat)); sink = Math.max(sink, h.y - a.y - up);
      }
      const most = 0.10 * kl; sink = Math.min(sink, most); hips.y -= sink;
      for (const [i, a] of ankles.entries()) {
        const f = this.feet[i], h = roots[i], up = h.y - sink - a.y, far = Math.sqrt(Math.max(0.01, legMax * legMax - up * up)), flat = Math.hypot(h.x - a.x, h.z - a.z);
        if (flat > far) { const k = 1 - far / flat, dx = (h.x - a.x) * k, dz = (h.z - a.z) * k; a.x += dx; a.z += dz; f.p.x += dx; f.p.z += dz; if (f.t < 1) { f.from.x += dx; f.from.z += dz; } }
      }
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
    this.layer?.(P, dt);                                  // recorded motion laid over the pose (live.js)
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
    const hold = (side, grip, dir = s.dir) => {                         // wrist position for a hand closed round the hilt
      const sh = this.pos[b('arm' + side)]; fwd.subVectors(grip, sh); fwd.addScaledVector(dir, -fwd.dot(dir)).normalize();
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
    const O = this.off;
    if (P.holdL > 0.5) {                                     // something of its own in the left hand: a bow, a shield, a second knife
      local(P.l, O.pos); this.dirW(P.lb, O.dir).normalize(); this.dirW(P.le, O.edge); O.edge.addScaledVector(O.dir, -O.edge.dot(O.dir)).normalize(); place('L', O.pos); hold('L', O.pos, O.dir);
      const sh = this.pos[b('armL')], max = (this.arm + this.fore) * 0.985, d = wrist.distanceTo(sh); if (d > max) { t3.subVectors(sh, wrist).multiplyScalar((d - max) / d); O.pos.add(t3); wrist.add(t3); }
      limb('L', wrist.clone(), pole('L', P.poleL), fwd.clone(), O.dir); O.q.setFromRotationMatrix(m4.makeBasis(t1.crossVectors(O.dir, O.edge), O.dir, O.edge));
    } else if (P.two > 0.02) {
      const lg = V().copy(s.pos).addScaledVector(s.dir, -(P.gap || 0.105) * Math.min(1.15, ka)); place('L', lg); hold('L', lg); const goal = wrist.clone(), hd = fwd.clone();
      if (P.two < 0.98) { local(P.l, free); goal.lerp(free, 1 - P.two); }
      limb('L', goal, pole('L', P.poleL), hd, P.two > 0.5 ? s.dir : null);
    } else { local(P.l, free); place('L', free); limb('L', free.clone(), pole('L', P.poleL), null, null); }
    s.q.setFromRotationMatrix(m4.makeBasis(t1.crossVectors(s.dir, s.edge), s.dir, s.edge));
  }

  // ---- feet. A foot on the ground never slides. Three ways to step:
  //   travelling: both legs run through one shared cycle whose rhythm follows the speed (short shuffles sideways, long strides with a moment in the air when sprinting)
  //   a strike or dodge that says exactly which foot moves and when it must land
  //   otherwise: a small correcting step once the body has moved too far from the foot
  walk(P, dt) {
    const speed = Math.hypot(this.vel.x, this.vel.z), kl = this.kl, G = this.gait, run = clamp((speed - 3.5) / 1.9, 0, 1) * (P.loco > 0.5 ? 1 : 0); this.speed = speed; this.landed = null;
    G.run += (run - G.run) * (1 - Math.exp(-12 * dt));
    const want = this.feet.map((f, i) => { const o = i ? P.fr : P.fl; return { w: this.world([o[0] * kl * (1 - 0.35 * G.run), 0, o[2] * kl * (1 - 0.85 * G.run)], V()), yaw: this.yaw + o[3] * (1 - G.run), o }; });
    const near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)), land = f => { f.t = 1; f.lift = 0; f.p.y = 0; this.landed = f; };
    if (P.fm > 0.5) {
      const k = this.wasFm ? 1 - Math.exp(-38 * dt) : 1 - Math.exp(-20 * dt); this.wasFm = true; G.on = false; G.w *= Math.exp(-10 * dt); this.bob *= Math.exp(-12 * dt);
      for (const [i, f] of this.feet.entries()) { f.p.x += this.moved.x; f.p.z += this.moved.z; f.p.lerp(want[i].w, k); f.p.y = 0; f.yaw = near(f.yaw, want[i].yaw); f.t = 1; f.lift = 0; f.heel = 0; f.mode = ''; } return;
    }
    this.wasFm = false;
    const go = P.loco > 0.5 && speed > (G.on ? 0.35 : 0.6); G.w += ((go ? 1 : 0) - G.w) * (1 - Math.exp(-(go ? 14 : 9) * dt));
    this.feet.forEach((f, i) => { if (Math.hypot(want[i].w.x - f.p.x, want[i].w.z - f.p.z) > 1.7 * kl) { f.p.copy(want[i].w); f.yaw = want[i].yaw; f.t = 1; f.lift = 0; } });   // left behind: catch up at once
    if (go) this.stride(P, dt, want, speed, near, land); else { if (G.on) { G.on = false; for (const f of this.feet) if (f.t < 1) { f.mode = 'fix'; f.from.copy(f.p); f.y0 = f.yaw; f.t = 0; f.dur = 0.15; f.high = 0.04 * kl; } } G.shuf *= Math.exp(-8 * dt); this.settleFeet(P, dt, want, speed, near, land); this.bob *= Math.exp(-10 * dt); }
  }
  stride(P, dt, want, speed, near, land) {
    const G = this.gait, kl = this.kl, r = G.run, s = Math.sin(this.yaw), c = Math.cos(this.yaw), vf = (this.vel.x * s + this.vel.z * c) / speed, vl = (this.vel.x * c - this.vel.z * s) / speed;
    const shuf = clamp(Math.max(Math.abs(vl) * 1.25 - 0.15, -vf), 0, 1) * (1 - r); G.shuf += (shuf - G.shuf) * (1 - Math.exp(-10 * dt));
    const size = Math.sqrt(kl), cyc = ((0.27 + 0.52 / (speed + 0.6)) * (1 - 0.24 * G.shuf) * (1 - r) + 0.52 * r) * size, down = 0.54 + (0.30 - 0.54) * r, ahead = 0.50 - 0.10 * r;
    // which foot is in front along the way we are going; in a shuffle the other one follows close behind so the legs never cross
    const lead = (P.fl[0] - P.fr[0]) * vl + (P.fl[2] - P.fr[2]) * vf > 0, close = 0.5 - 0.22 * G.shuf, lag = lead ? close : 1 - close;
    if (!G.on) { G.on = true; G.lag = lag; G.ph = lead ? down : (down + lag) % 1; } G.lag += clamp(lag - G.lag, -2.5 * dt, 2.5 * dt); G.ph = (G.ph + dt / cyc) % 1;
    this.feet.forEach((f, i) => {
      const ph = (((i ? G.ph - G.lag : G.ph) % 1) + 1) % 1, W = want[i];
      if (ph < down) { if (f.t < 1) { land(f); } f.mode = 'plant'; f.pitch0 = 0; return; }
      const x = (ph - down) / (1 - down);
      if (f.mode !== 'swing') { if (x > 0.55) return; f.mode = 'swing'; f.from.copy(f.p); f.y0 = f.yaw; f.x0 = x; f.t = 0; f.lift0 = f.lift; }
      f.t = clamp((x - f.x0) / (1 - f.x0), 0, 0.999); const left = (1 - x) * (1 - down) * cyc, t = f.t, k = (t * t * (3 - 2 * t)) * (1 - 0.35 * r) + t * 0.35 * r;
      f.to.copy(W.w).addScaledVector(this.vel, left + down * cyc * ahead); f.p.lerpVectors(f.from, f.to, k); f.p.y = 0; f.yaw = f.y0 + (near(f.y0, W.yaw) - f.y0) * k;
      f.lift = ((0.035 + speed * 0.013) * (1 - r) * Math.sin(Math.PI * t) + r * (0.34 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 1.25) + 0.05 * Math.sin(Math.PI * t))) * kl; f.swing = t;
    });
    const a = 2 * Math.PI * (G.ph - 0.0), mid = 4 * Math.PI * (G.ph - down / 2); G.c = Math.cos(a); G.s = Math.sin(a); G.c2 = Math.cos(mid);
    this.bob += (-(0.012 * (1 - r) * Math.min(1, speed / 2.5) * (1 - G.shuf * 0.5) + 0.036 * r) * G.c2 * kl - this.bob) * (1 - Math.exp(-30 * dt));
  }
  settleFeet(P, dt, want, speed, near, land) {
    const kl = this.kl, dur = clamp(0.24 - speed * 0.016, 0.13, 0.24) * (P.quick || 1), S = P.step; let worst = -1, far = (0.16 + speed * 0.05) * kl * (P.quick < 1 ? 0.8 : 1);
    for (const [i, a, b, T, near2] of S || []) {              // steps with an appointment: which foot, leaves at, lands at, now, how much of the present speed will last
      const f = this.feet[i]; if (T >= a && T < b && !(f.mode === 'date' && f.due === b)) { f.mode = 'date'; f.due = b; f.keep = near2; f.from.copy(f.p); f.y0 = f.yaw; f.t = 0; f.dur = Math.max(0.04, b - T); f.high = 0.085 * kl; }
    }
    const held = S && S[0][3] < Math.max(...S.map(q => q[2])) + 0.10;
    this.feet.forEach((f, i) => {
      if (want[i].o[1] > 0.03) { f.p.lerp(want[i].w, 1 - Math.exp(-34 * dt)); f.p.y = 0; f.yaw = want[i].yaw; f.t = 1; f.lift = 0; f.mode = ''; return; }                 // a lifted (kicking) foot follows the pose
      if (held || f.t < 1 || this.feet[1 - i].t < 0.80) return;
      t3.copy(want[i].w).addScaledVector(this.vel, dur * 0.35); const e = Math.hypot(t3.x - f.p.x, t3.z - f.p.z) + Math.abs(near(f.yaw, want[i].yaw) - f.yaw) * 0.22; if (e > far) { far = e; worst = i; }
    });
    if (worst >= 0) { const f = this.feet[worst]; f.mode = 'fix'; f.from.copy(f.p); f.y0 = f.yaw; f.t = 0; f.dur = dur; f.high = (0.045 + speed * 0.014) * kl; }
    this.feet.forEach((f, i) => {
      if (f.t >= 1) return; f.t = Math.min(1, f.t + dt / f.dur); const x = f.t, k = x * x * (3 - 2 * x), left = f.dur * (1 - x);
      f.to.copy(want[i].w).addScaledVector(this.vel, f.mode === 'date' ? left * f.keep : left + dur * 0.4); f.p.lerpVectors(f.from, f.to, k); f.lift = Math.sin(Math.PI * x) * f.high; f.yaw = f.y0 + (near(f.y0, want[i].yaw) - f.y0) * k; f.p.y = 0; if (x >= 1) land(f);
    });
  }
  ankleGoal(f, P, i) {
    const o = i ? P.fr : P.fl, kl = this.kl, a = this.bind[this.b(i ? 'footR' : 'footL')], up = a.y + f.lift + (o[1] || 0) * kl, r = this.gait.run; let pitch = o[4] || 0;
    if (f.t < 1) {                                          // toes last off the ground, heel first back onto it
      const x = f.t, walk = 0.75 * Math.sin(Math.PI * Math.min(1, x * 1.25)) * clamp((this.speed || 0) * 0.25, 0.15, 1) - 0.20 * clamp((x - 0.75) * 4, 0, 1), sprint = x < 0.35 ? 0.85 + x * 1.6 : 1.41 - (x - 0.35) * 2.55; pitch += f.mode === 'swing' ? walk + (sprint - walk) * r : walk;
    }
    f.pitch = pitch; return V(f.p.x, up + (o[1] ? 0 : Math.sin(clamp(pitch, 0, 1.2)) * 0.13 * kl * (f.t < 1 ? 1 - 0.6 * r : 1)), f.p.z);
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
    let drop = P.sink * this.kl;
    if (P.hug > 0.01) {                                     // rolling: whatever is lowest rests on the ground, so the body neither sinks in nor floats
      let low = 9; for (const [n, r, up] of [['head', 0.12, 0.11], ['chest', 0.15, 0.08], ['spine', 0.13, 0], ['shinL', 0.06, 0], ['shinR', 0.06, 0], ['footL', 0.08, 0], ['footR', 0.08, 0]]) { const i = this.b(n); low = Math.min(low, t1.set(0, up * this.kl, 0).applyQuaternion(this.rot[i]).y + this.pos[i].y - r * this.kl); } low = Math.min(low, this.pos[0].y - 0.15 * this.kl);
      for (let i = 0; i < 21; i++) this.pos[i].y -= low * P.hug; drop -= low * P.hug;
    }
    for (const s of [this.sword, this.off]) { s.pos.sub(c).applyQuaternion(q).add(c); s.pos.y += drop; s.q.premultiply(q); s.dir.applyQuaternion(q); s.edge.applyQuaternion(q); }
  }

  // ---- hair, scarf, coat: each bone chases its resting direction with a little delay
  initSprings(chains) {
    const kind = { hair: { stiff: 34, drag: 0.30, fall: 0.6, wind: 0.5 }, cloth: { stiff: 13, drag: 0.24, fall: 4.6, wind: 0.8, most: 0.95 }, ribbon: { stiff: 7, drag: 0.17, fall: 3.0, wind: 2.6, most: 1.15 }, tail: { stiff: 13, drag: 0.20, fall: 5.2, wind: 1.1, most: 1.05 } };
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
      if (c.kind !== 'hair') { for (const B of balls) if (B.for[c.kind]) { t3.subVectors(l.cur, B.w); const pad = c.kind === 'cloth' ? 0.055 : 0.02, d = t3.length(), r = B.r + pad; if (d < r) l.cur.copy(B.w).addScaledVector(t3, r / (d || 1));
        if (c.kind === 'cloth') { t3.lerpVectors(head, l.cur, 0.55).sub(B.w); const m = t3.length(), q = B.r + 0.035; if (m < q) l.cur.addScaledVector(t3, (q - m) / (m || 1) / 0.55); } }   // the middle of each length has to clear the leg too
        if (l.cur.y < 0.03) l.cur.y = 0.03; fix(); }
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
