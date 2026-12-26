// One fighter on screen: reads the fight's state, picks the pose, smooths between moves, drives the face and the sword.
import * as THREE from 'three';
import { Model } from './model.js'; import { Rig } from './rig.js'; import { Sword } from './weapons.js'; import * as M from './poses.js'; import { strike } from './cuts.js'; import * as Anime from './anime.js'; import { Echo } from './echo.js'; import { Live, motion } from './live.js';
const KEYS = ['hip', 'hipR', 'chestR', 'headR', 'g', 'l', 'r', 'poleL', 'poleR', 'fl', 'fr', 'look', 'two', 'tumble', 'lay', 'sink'];
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const flat = P => { const o = []; for (const k of KEYS) Array.isArray(P[k]) ? o.push(...P[k]) : o.push(P[k]); return o; };
const unflat = (P, a) => { let i = 0; for (const k of KEYS) if (Array.isArray(P[k])) for (let j = 0; j < P[k].length; j++) P[k][j] = a[i++]; else P[k] = a[i++]; };

const m4 = new THREE.Matrix4(), bx = new THREE.Vector3(), by = new THREE.Vector3(), bz = new THREE.Vector3();
const blade = (P, out) => { by.set(...P.b).normalize(); bz.set(...P.e).addScaledVector(by, -by.dot(bz)); if (bz.lengthSq() < 1e-5) bz.set(by.y, -by.x, 0.1).addScaledVector(by, -0.1 * by.z); bz.normalize(); bx.crossVectors(by, bz); return out.setFromRotationMatrix(m4.makeBasis(bx, by, bz)); };
const turnVec = (q, out) => { const s = q.w < 0 ? -1 : 1, n = Math.hypot(q.x, q.y, q.z); return n < 1e-6 ? out.set(0, 0, 0) : out.set(q.x, q.y, q.z).multiplyScalar(s * 2 * Math.atan2(n, s * q.w) / n); };

export class Actor {
  constructor(asset, fighter, scene, o = {}) {
    this.f = fighter; this.model = new Model(asset, o); this.rig = new Rig(this.model); this.sword = o.sword || new Sword(fighter.weapon, fighter.weaponId, asset.meta.name);
    scene.add(this.model.group, this.sword.group); this.scene = scene; this.time = Math.random() * 5; this.jolt = 0; this.joltV = 0; this.over_ = null; this.offB = new THREE.Vector3(); this.offBV = new THREE.Vector3(); this.mode = ''; this.blinkAt = 2; this.ready = 1; this.ground = null; this.expr = 'calm';
    this.head = new THREE.Vector3(); this.style = fighter.style;
    if (o.live && motion()) { this.live = new Live(this); this.rig.layer = (P, dt) => this.live.apply(P, dt); }
  }
  // afterimages of the anime style; tint: the colour they are made of
  trailBehind(dt, tint) { const f = this.f, a = f.act, fast = a.name === 'strike' ? !a.landed ? a.wind - a.t < 0.11 && Math.hypot(f.vx, f.vz) > 5 : !!a.through : a.name === 'dodge' && a.t < a.dur * 0.55; if (!this.echo && !fast) return; (this.echo ||= new Echo(this, this.scene, tint)).update(dt, fast); }
  dispose() { this.echo?.dispose(); this.scene.remove(this.model.group, this.sword.group); this.model.skeleton.dispose(); this.model.u.uPal.value.dispose(); this.sword.u.uPal.value.dispose(); }
  hitBlade(k = 1) { this.jolt = Math.min(this.jolt + k, 1.6); }

  target(foe) {                                             // the aimed weak spot, seen from between this fighter's shoulders
    const r = this.rig, a = this.f.act; if (a.local && a.landed) return a.local;
    foe.rig.spot(a.spot, v1); v1.sub(r.root).applyQuaternion(q1.copy(r.aimQ).invert());
    a.local = [v1.x / r.ka, (v1.y - (r.shoulderY - 0.1 * r.ka - 0.09 * r.kl)) / r.ka, v1.z / r.ka]; return a.local;
  }
  choose(foe) {
    const G = this.rig.gait, f = this.f, a = f.act, t = this.time, s = Math.sin(f.yaw), c = Math.cos(f.yaw), mv = [f.vx * c - f.vz * s, f.vx * s + f.vz * c];
    if (this.style === 'anime' && this.ready >= 1) { const P = Anime.choose(f, t, mv, () => this.target(foe), G, this.mem ||= {}); if (P) return P; }
    switch (a.name) {
      case 'strike': return strike(f, t, mv, this.target(foe), G);
      case 'kick': return M.kick(f, t, mv, G); case 'punch': return M.punch(f, t, mv, G); case 'disarm': return M.disarm(f, t, mv, G);
      case 'dodge': return M.dodge(f, t, mv); case 'hurt': return M.hurt(f, t, mv, G); case 'stagger': return M.stagger(f, t, mv, G);
      case 'patch': return M.patch(f, t); case 'grab': return M.grab(f, t, mv, G); case 'rise': return M.rise(f, t); case 'dead': return M.death(f, t); case 'feint': return M.feint(f, t, mv, G);
    }
    if (f.winT !== undefined) return M.win(f, t);
    if (this.ready < 1) return M.salute(f, t, M.clamp((this.ready - 0.45) / 0.5, 0, 1));
    return f.guard.on || a.name === 'recoil' ? M.guard(f, t, mv, G) : M.idle(f, t, mv, G);
  }
  update(dt, foe) {
    const f = this.f, a = f.act; this.time += dt; if (dt > 0) this.jolt *= Math.exp(-11 * dt);
    const mode = a.name === 'idle' || a.name === 'recoil' ? (f.guard.on ? 'guard-' + f.guard.spot : f.armed ? f.winT !== undefined ? 'win' : f.running ? 'run' : 'idle' : 'fists') : a;
    if (this.style === 'anime' && !this.live) { const s = Math.sin(f.yaw), c = Math.cos(f.yaw); Anime.heading(f, [f.vx * c - f.vz * s, f.vx * s + f.vz * c], dt, this.mem ||= {}); }
    const P = this.choose(foe); if (a.name !== 'idle' && a.name !== 'recoil' && a.name !== 'feint' && !P.stay) P.loco = 0;
    // moves flow into each other: whatever the body was doing, position and speed, is carried over and dies away like a damped spring
    const now = flat(P), B = blade(P, new THREE.Quaternion());
    if (mode !== this.mode) {
      if (this.out) {
        const ti = KEYS.slice(0, KEYS.indexOf('tumble')).reduce((s, k) => s + (Array.isArray(P[k]) ? P[k].length : 1), 0);
        this.over_ = this.out.map((v, i) => v - now[i]); this.offV = this.outV ? this.outV.map(v => M.clamp(v, -9, 9)) : now.map(() => 0); if (Math.abs(this.over_[ti]) > 2) this.over_[ti] = this.offV[ti] = 0;
        turnVec(q1.copy(B).invert().premultiply(this.outB), this.offB); if (this.outBV) this.offBV.copy(this.outBV).clampLength(0, 22); else this.offBV.set(0, 0, 0);
      }
      const span = typeof mode === 'string' ? (mode.startsWith('guard') ? 0.14 : mode === 'win' ? 0.42 : 0.32) : a.name === 'strike' ? Math.min(0.24, (a.wind || 0.3) * 0.55) : a.name === 'dodge' || a.name === 'hurt' ? 0.11 : a.name === 'dead' ? 0.14 : 0.17; this.stiff = 4.6 / span; this.mode = mode;
    }
    if (this.over_) {
      const w = this.stiff, d = Math.exp(-w * dt); for (let i = 0; i < now.length; i++) { const x = this.over_[i], c = this.offV[i] + w * x; this.over_[i] = (x + c * dt) * d; this.offV[i] = (this.offV[i] - c * w * dt) * d; now[i] += this.over_[i]; } unflat(P, now);
      v1.copy(this.offB).multiplyScalar(w).add(this.offBV); this.offB.addScaledVector(v1, dt).multiplyScalar(d); this.offBV.addScaledVector(v1, -w * dt).multiplyScalar(d); const an = this.offB.length(); if (an > 1e-4) B.premultiply(q1.setFromAxisAngle(v2.copy(this.offB).divideScalar(an), an));
    }
    if (dt > 0) { if (this.out) { this.outV = now.map((v, i) => (v - this.out[i]) / dt); this.outBV = turnVec(q1.copy(this.outB).invert().premultiply(B), new THREE.Vector3()).divideScalar(dt); } } this.out = now; this.outB = B.clone();
    v1.set(0, 1, 0).applyQuaternion(B); P.b = [v1.x, v1.y, v1.z]; v1.set(0, 0, 1).applyQuaternion(B); P.e = [v1.x, v1.y, v1.z];
    this.weight(P, dt);
    if (this.jolt > 0.01) { const j = this.jolt, w = Math.sin(this.time * 55) * 0.012 * j; P.g[2] -= 0.09 * j; P.g[1] += w; P.chestR[1] -= 0.10 * j; P.hip[2] -= 0.06 * j; P.hip[1] -= 0.03 * j; P.b[2] -= 0.22 * j; }
    if (this.eyesOn) v2.copy(this.eyesOn); else foe && foe.rig.spot('head', v2);
    if (this.live) { const s = Math.sin(f.yaw), c = Math.cos(f.yaw); this.live.plan(P, [f.vx * c - f.vz * s, f.vx * s + f.vz * c], dt); }
    this.rig.solve(P, f.x, f.z, f.yaw, dt, foe || this.eyesOn ? v2 : null); this.pose = P;
    this.face(dt); this.placeSword(P, dt); this.head.copy(this.model.u.uHeadPos.value);
    this.model.show('plate', f.armor.heart > 0);
  }
  // plays recorded motion instead of the fight (only the move review page does this)
  replay(mocap, id, t, dt, o) {
    this.time += dt; mocap.pose(this.rig, id, t, dt, o); this.face(dt); const g = this.sword.group, s = this.rig.sword; g.position.copy(s.pos); g.quaternion.copy(s.q); this.head.copy(this.model.u.uHeadPos.value);
  }
  // the body has weight: it leans into a start, rocks back when it stops, and settles
  weight(P, dt) {
    const f = this.f, L = this.lag ||= { x: 0, z: 0, vx: 0, vz: 0 }, s = Math.sin(f.yaw), c = Math.cos(f.yaw), tx = f.vx * c - f.vz * s, tz = f.vx * s + f.vz * c, h = Math.min(dt, 1 / 30), w = 15, z = 0.62;
    if (h > 0) { L.vx += ((tx - L.x) * w * w - 2 * z * w * L.vx) * h; L.x += L.vx * h; L.vz += ((tz - L.z) * w * w - 2 * z * w * L.vz) * h; L.z += L.vz * h; }
    if (f.act.name === 'dead' || f.act.name === 'dodge' || f.act.name === 'patch') return; const k = P.loco > 0.5 ? 1 : 0.45, dx = M.clamp(tx - L.x, -3, 3) * k, dz = M.clamp(tz - L.z, -4, 4) * k;
    P.chestR[1] += dz * 0.062; P.hipR[1] += dz * 0.030; P.chestR[2] -= dx * 0.060; P.hipR[2] -= dx * 0.030; P.hip[1] -= Math.min(0.09, Math.hypot(dx, dz) * 0.026); P.hip[2] -= dz * 0.012; P.hip[0] -= dx * 0.012; P.g[2] -= dz * 0.010; P.headR[1] -= dz * 0.030;
  }
  face(dt) {
    const f = this.f, a = f.act; let e = this.expr; this.blinkAt -= dt;
    if (a.name === 'dead') e = a.t < 0.5 ? 'hurt' : 'dead'; else if (this.forceLook) e = this.forceLook;
    else if (f.last.active) e = 'fury'; else if (a.name === 'hurt' || (a.name === 'stagger' && a.t < a.dur * 0.6)) e = 'hurt'; else if ((a.name === 'strike' || a.name === 'kick' || a.name === 'punch' || a.name === 'disarm') && a.t > a.wind * 0.62 && a.t < a.wind + 0.28) e = 'shout';
    else if (f.winT > 0.9) e = 'smile'; else if (a.name === 'patch') e = 'hurt'; else e = 'focus';
    if (this.blinkAt < 0) { if (this.blinkAt < -0.09) this.blinkAt = 1.4 + Math.random() * 3.6; else if (e === 'focus' || e === 'calm' || e === 'smile') e = 'blink'; }
    this.model.look(e);
  }
  placeSword(P, dt) {
    const f = this.f, g = this.sword.group, s = this.rig.sword, dead = f.act.name === 'dead';
    if (f.armed && P.hold > 0.5) { g.position.copy(s.pos); g.quaternion.copy(s.q); this.ground = null; g.visible = true; return; }
    if (f.act.name === 'grab') { const k = f.act.t / f.act.dur; if (k > 0.5) { g.position.copy(this.rig.pos[this.rig.b('handR')]); } return; }
    if (!this.ground) {
      this.ground = { from: g.position.clone(), q: g.quaternion.clone(), t: 0 };
      if (dead || !f.sword) { v1.set(-0.55, 0, 0.35).applyQuaternion(this.rig.rootQ).add(this.rig.root); this.ground.to = v1.clone().setY(0.03); this.ground.toQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, f.yaw + 1.1, 'YXZ')); this.ground.dur = 0.42; this.ground.high = 0.1; this.ground.turns = 0; }
      else { this.ground.to = new THREE.Vector3(f.sword.x, this.sword.length * 0.80, f.sword.z); this.ground.toQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI + 0.26, f.yaw * 3, 0.12, 'YXZ')); this.ground.dur = 0.85; this.ground.high = 2.2; this.ground.turns = 3; this.ground.stick = true; }
    }
    const G = this.ground, was = G.t; G.t = Math.min(1, G.t + dt / G.dur); g.position.lerpVectors(G.from, G.to, G.t); g.position.y += Math.sin(Math.PI * G.t) * G.high; g.quaternion.copy(G.q).slerp(G.toQ, G.t);
    if (G.turns) g.quaternion.multiply(q1.setFromAxisAngle(v1.set(1, 0, 0), G.turns * 2 * Math.PI * (1 - Math.pow(1 - G.t, 1.4)))); if (was < 1 && G.t >= 1) this.dropped = true;
  }
  bladeEnds(a, b) { const g = this.sword.group; a.set(0, this.sword.length * 0.30, 0).applyQuaternion(g.quaternion).add(g.position); b.set(0, this.sword.length, 0).applyQuaternion(g.quaternion).add(g.position); }
}
