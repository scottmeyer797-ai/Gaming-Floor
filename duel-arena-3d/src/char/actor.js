// One fighter on screen: reads the fight's state, picks the pose, smooths between moves, drives the face and the sword.
import * as THREE from 'three';
import { Model } from './model.js'; import { Rig } from './rig.js'; import { Sword } from './weapons.js'; import * as M from './poses.js';
const KEYS = ['hip', 'hipR', 'chestR', 'headR', 'g', 'b', 'e', 'l', 'r', 'poleL', 'poleR', 'fl', 'fr', 'look', 'two', 'tumble', 'lay', 'sink'];
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const flat = P => { const o = []; for (const k of KEYS) Array.isArray(P[k]) ? o.push(...P[k]) : o.push(P[k]); return o; };
const unflat = (P, a) => { let i = 0; for (const k of KEYS) if (Array.isArray(P[k])) for (let j = 0; j < P[k].length; j++) P[k][j] = a[i++]; else P[k] = a[i++]; };

export class Actor {
  constructor(asset, fighter, scene, o = {}) {
    this.f = fighter; this.model = new Model(asset, o); this.rig = new Rig(this.model); this.sword = new Sword(fighter.weapon, fighter.weaponId, asset.meta.name);
    scene.add(this.model.group, this.sword.group); this.scene = scene; this.time = Math.random() * 5; this.jolt = 0; this.joltV = 0; this.offset = null; this.mode = ''; this.blinkAt = 2; this.ready = 1; this.ground = null; this.expr = 'calm';
    this.head = new THREE.Vector3();
  }
  dispose() { this.scene.remove(this.model.group, this.sword.group); this.model.skeleton.dispose(); this.model.u.uPal.value.dispose(); this.sword.u.uPal.value.dispose(); }
  hitBlade(k = 1) { this.jolt = Math.min(this.jolt + k, 1.6); }

  target(foe) {                                             // the aimed weak spot, seen from between this fighter's shoulders
    const r = this.rig, a = this.f.act; if (a.local && a.landed) return a.local;
    foe.rig.spot(a.spot, v1); v1.sub(r.root).applyQuaternion(q1.copy(r.rootQ).invert());
    a.local = [v1.x / r.ka, (v1.y - (r.shoulderY - 0.1 * r.ka - 0.09 * r.kl)) / r.ka, v1.z / r.ka]; return a.local;
  }
  choose(foe) {
    const f = this.f, a = f.act, t = this.time, s = Math.sin(f.yaw), c = Math.cos(f.yaw), mv = [f.vx * c - f.vz * s, f.vx * s + f.vz * c];
    switch (a.name) {
      case 'strike': return M.strike(f, t, mv, this.target(foe));
      case 'kick': return M.kick(f, t, mv); case 'punch': return M.punch(f, t, mv); case 'disarm': return M.disarm(f, t, mv);
      case 'dodge': return M.dodge(f, t, mv); case 'hurt': return M.hurt(f, t, mv); case 'stagger': return M.stagger(f, t, mv);
      case 'patch': return M.patch(f, t); case 'grab': return M.grab(f, t, mv); case 'rise': return M.rise(f, t); case 'dead': return M.death(f, t); case 'feint': return M.feint(f, t, mv);
    }
    if (f.winT !== undefined) return M.win(f, t);
    if (this.ready < 1) return M.salute(f, t, M.clamp((this.ready - 0.45) / 0.5, 0, 1));
    return f.guard.on || a.name === 'recoil' ? M.guard(f, t, mv) : M.idle(f, t, mv);
  }
  update(dt, foe) {
    const f = this.f, a = f.act; this.time += dt; if (dt > 0) this.jolt *= Math.exp(-11 * dt);
    const mode = a.name === 'idle' || a.name === 'recoil' ? (f.guard.on ? 'guard-' + f.guard.spot : f.armed ? f.winT !== undefined ? 'win' : f.running ? 'run' : 'idle' : 'fists') : a;
    const P = this.choose(foe);
    if (mode !== this.mode) {                                // carry the old pose over and let it fade
      const now = flat(P); if (this.out) { this.offset = this.out.map((v, i) => v - now[i]); const ti = KEYS.slice(0, KEYS.indexOf('tumble')).reduce((s, k) => s + (Array.isArray(P[k]) ? P[k].length : 1), 0); if (Math.abs(this.offset[ti]) > 2) this.offset[ti] = 0; }
      this.fade = 0; this.span = typeof mode === 'string' ? (mode.startsWith('guard') ? 0.12 : mode === 'win' ? 0.35 : 0.26) : a.name === 'strike' ? Math.min(0.24, a.wind * 0.5) : a.name === 'dodge' || a.name === 'hurt' ? 0.08 : a.name === 'dead' ? 0.12 : 0.14; this.mode = mode;
    }
    if (this.offset && this.fade < 1) {
      this.fade = Math.min(1, this.fade + dt / this.span); const x = 1 - this.fade, k = x * x * x * (1 + 3 * this.fade); const now = flat(P); for (let i = 0; i < now.length; i++) now[i] += this.offset[i] * k; unflat(P, now);
    }
    const n = Math.hypot(...P.b) || 1; P.b = P.b.map(v => v / n); this.out = flat(P);
    if (this.jolt > 0.01) { const j = this.jolt, w = Math.sin(this.time * 55) * 0.012 * j; P.g[2] -= 0.09 * j; P.g[1] += w; P.chestR[1] -= 0.10 * j; P.hip[2] -= 0.06 * j; P.hip[1] -= 0.03 * j; P.b[2] -= 0.22 * j; }
    if (this.eyesOn) v2.copy(this.eyesOn); else foe && foe.rig.spot('head', v2);
    this.rig.solve(P, f.x, f.z, f.yaw, dt, foe || this.eyesOn ? v2 : null); this.pose = P;
    this.face(dt); this.placeSword(P, dt); this.head.copy(this.model.u.uHeadPos.value);
    this.model.show('plate', f.armor.heart > 0);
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
