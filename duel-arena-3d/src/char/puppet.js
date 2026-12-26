// A fighter that plays moves written as key poses (classes.js), with the bow, knives, staff, or sword and shield in hand.
// The duel rules are not involved: this is for trying moves out before they go into the fight.
import * as THREE from 'three';
import { Model } from './model.js'; import { Rig } from './rig.js'; import { Sword } from './weapons.js'; import { Prop } from './arms.js'; import { Echo } from './echo.js'; import { STANCE, clamp, idle, norm, pose, ss } from './poses.js'; import { KIND, Trail } from '../world/fx.js'; import { orb, now } from '../world/missiles.js'; import { ELEMENT } from '../world/elements.js'; import { ROSTER } from '../play/roster.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), v1 = V(), v2 = V(), v3 = V(), q1 = Q(), m4 = new THREE.Matrix4(), { min, max, abs, sin, cos, exp } = Math;
const basis = (y, z, out) => { const Y = V(...y).normalize(), Z = V(...z); Z.addScaledVector(Y, -Y.dot(Z)).normalize(); return out.setFromRotationMatrix(m4.makeBasis(V().crossVectors(Y, Z), Y, Z)); };
// what each class carries, and where it hangs while the hands are empty: [bone, offset, up, face]
export const KIT = { bow: { off: 'bow', quiver: 1, offSize: 1.12 }, knife: { main: 'knife', off: 'knife' }, staff: { main: 'staff' }, shield: { main: 'sword', off: 'shield', size: 0.84 }, swap: { main: 'sword', off: 'bow', quiver: 1, offSize: 1.12 }, long: { main: 'sword' } };
const STOW = { bow: ['chest', [0.02, -0.06, -0.19], [0.55, 0.84, 0], [0, 0, -1]], shield: ['chest', [0, -0.08, -0.17], [0, 1, 0], [0, 0, -1]], staff: ['chest', [0.02, 0.02, -0.18], [-0.52, 0.85, 0], [0, 0, 1]], sword: ['root', [0.17, 0.03, 0.10], [0.10, -0.52, -0.85], [0, -0.85, 0.52]], knife: ['root', [-0.12, 0.02, -0.15], [0.95, -0.28, 0], [0, 0, -1]], knifeL: ['root', [0.12, 0.05, -0.17], [-0.95, -0.28, 0], [0, 0, -1]] };

// ---- key poses. A move is a list of [time, part, part...]; every key is the class stance with the parts laid over it.
// x, z: metres moved to the left / forward, up: height of a jump, charge / palm: size of the magic at the staff / left hand, ward / circle: magic shield and circle, seen: 0 while out of sight
const EXTRA = { x: 0, z: 0, up: 0, charge: 0, palm: 0, ward: 0, circle: 0, seen: 1 }, STEP = ['hold', 'holdL', 'fm', 'arrow', 'nock', 'loco', 'step', 'seen', 'hug'], LATE = { hip: 0.030, hipR: 0.036, chestR: 0.018, headR: -0.02 };
function compile(move, base) {
  const rows = move.keys.map(([t, ...parts]) => { const P = pose(base, { loco: 0 }, move.all, ...parts); for (const k in EXTRA) { P[k] = EXTRA[k]; for (const p of [move.all, ...parts]) if (p?.[k] !== undefined) P[k] = p[k]; } return P; }), T = move.keys.map(k => k[0]), n = T.length, smooth = [];
  // monotone cubic curves: a key that is an extreme is reached softly and held, a key on the way is passed at speed
  const curve = Y => { const m = Array(n).fill(0); for (let i = 1; i < n - 1; i++) { const a = (Y[i] - Y[i - 1]) / (T[i] - T[i - 1]), b = (Y[i + 1] - Y[i]) / (T[i + 1] - T[i]); m[i] = a * b <= 0 ? 0 : 2 * a * b / (a + b); } return t => { if (t <= T[0]) return Y[0]; if (t >= T[n - 1]) return Y[n - 1]; let i = 0; while (T[i + 1] < t) i++; const h = T[i + 1] - T[i], s = (t - T[i]) / h, u = 1 - s; return Y[i] * (1 + 2 * s) * u * u + m[i] * h * s * u * u + Y[i + 1] * s * s * (3 - 2 * s) - m[i + 1] * h * s * s * u; }; };
  for (const k in rows[0]) { if (STEP.includes(k)) continue; const a = rows[0][k]; smooth.push([k, Array.isArray(a) ? a.map((_, j) => curve(rows.map(r => r[k][j]))) : curve(rows.map(r => r[k]))]); }
  return { base: pose(base), rows, T, dur: T[n - 1], at(t) { const P = {}; let i = 0; while (i < n - 1 && T[i + 1] <= t + 1e-6) i++; for (const k of STEP) P[k] = rows[i][k]; for (const [k, f] of smooth) { const u = t - (LATE[k] || 0); P[k] = Array.isArray(f) ? f.map(g => g(u)) : f(u); } return P; } };
}
const DIRS = ['b', 'e', 'lb', 'le'], made = new WeakMap(), ready = (move, base) => made.get(move) || made.set(move, compile(move, base)).get(move);
export const clip = ready;
// lays a sampled move over a body that is already standing or walking
export function layOn(P, K, B, w = 1) {
  for (const k in EXTRA) P[k] = k === 'seen' ? K[k] : K[k] * w; for (const k in K) if (k in EXTRA) continue; else if (STEP.includes(k)) P[k] = K[k]; else if (Array.isArray(K[k])) for (let i = 0; i < K[k].length; i++) P[k][i] += (K[k][i] - B[k][i]) * w; else P[k] += (K[k] - B[k]) * w; for (const k of DIRS) P[k] = norm(P[k]);
  if (P.up > 0.004) { P.fm = 1; P.pivot += P.up; P.hip[1] += P.up; P.fl[1] += P.up; P.fr[1] += P.up; } return P;
}
export const moveLength = move => move.keys[move.keys.length - 1][0];

export class Puppet {
  constructor(asset, who, scene, fx, cls) {
    this.who = who; this.cls = cls; this.kit = KIT[cls]; this.scene = scene; this.fx = fx; this.model = new Model(asset); this.rig = new Rig(this.model); this.time = Math.random() * 5; this.group = new THREE.Group(); scene.add(this.model.group, this.group); this.size = this.rig.ka;
    const K = this.kit; this.main = K.main === 'sword' ? new Sword({ blade: 0.95 }, K.off === 'shield' ? 'arm' : 'long', who) : K.main ? new Prop(K.main, who) : null; this.off = K.off ? new Prop(K.off, who) : null; if (K.off === 'bow') this.arrow = new Prop('arrow', who); if (K.quiver) this.quiver = new Prop('quiver', who); for (const p of [this.main, this.off, this.arrow, this.quiver]) if (p) this.group.add(p.group);
    this.model.show('plate', !(cls === 'staff' || cls === 'knife')); this.trails = [new Trail(scene), new Trail(scene)]; for (const t of this.trails) t.dress(null, ROSTER[who].trail); this.tips = [V(), V()]; this.seen = 1; this.blink = 2; this.empty = {}; this.f = { armed: true, weaponId: this.stance(), tired: 0, wounds: [], running: false };
  }
  stance() { return this.cls === 'swap' ? 'long' : this.cls; }
  put(x, z, yaw) { this.home = { x, z, yaw }; this.rig.first = true; this.trails.forEach(t => { t.pts = []; }); this.last = null; this.empty = {}; this.hands = {}; this.play(null); }
  play(move) { this.move = move ? ready(move, STANCE[move.stance || this.stance()]) : null; this.def = move; this.t = 0; this.blendFrom = this.P; this.since = 0; this.start = { ...(this.now || { x: 0, z: 0 }) }; if (!move) this.start = { x: 0, z: 0 }; }
  charge(el) { this.el = el; }
  step(dt, foe) {
    this.t += dt; this.time += dt; this.since += dt; const M = this.move, D = this.def, t = D?.loop ? this.t % M.dur : this.t, H = this.home, rig = this.rig;
    const K = M ? M.at(t) : null, at = K ? { x: this.start.x + K.x, z: this.start.z + K.z } : this.now || { x: 0, z: 0 }; if (this.last && dt > 0) { this.mv = [(at.x - this.last.x) / dt, (at.z - this.last.z) / dt]; if (Math.hypot(...this.mv) > 30) this.mv = [0, 0]; } else this.mv ||= [0, 0]; this.last = at; this.now = at;
    this.f.weaponId = D?.stance || this.stance(); this.f.running = !!D?.run; const P = idle(this.f, this.time, K ? K.loco > 0.5 ? this.mv : [0, 0] : [0, 0], rig.gait);
    if (K) {
      const B = M.base; for (const k in K) if (k in EXTRA) P[k] = K[k]; else if (STEP.includes(k)) P[k] = K[k]; else if (Array.isArray(K[k])) for (let i = 0; i < K[k].length; i++) P[k][i] += K[k][i] - B[k][i]; else P[k] += K[k] - B[k]; for (const k of DIRS) P[k] = norm(P[k]);
      if (K.up > 0.004) { P.fm = 1; P.pivot += K.up; P.hip[1] += K.up; P.fl[1] += K.up; P.fr[1] += K.up; this.air = true; } else if (this.air) { this.air = false; this.fx.dust(H.x + cos(H.yaw) * at.x + sin(H.yaw) * at.z, H.z - sin(H.yaw) * at.x + cos(H.yaw) * at.z, 6); }
    } else Object.assign(P, EXTRA);
    if (this.blendFrom && this.since < 0.14) { const w = ss(0, 0.14, this.since), A = this.blendFrom; for (const k of ['hip', 'hipR', 'chestR', 'headR', 'g', 'l', 'r', 'b', 'e', 'lb', 'le']) P[k] = P[k].map((v, i) => A[k][i] + (v - A[k][i]) * w); for (const k of ['lay', 'sink']) P[k] = A[k] + (P[k] - A[k]) * w; }
    const s = sin(H.yaw), c = cos(H.yaw), jolt = this.jolt = (this.jolt || 0) * exp(-dt * 16); if (jolt > 0.01) { P.hip[2] -= 0.05 * jolt; P.hip[1] -= 0.03 * jolt; P.chestR[1] -= 0.10 * jolt; P.l[2] -= 0.09 * jolt; P.g[2] -= 0.05 * jolt; }
    this.P = P; rig.solve(P, H.x + c * at.x + s * at.z, H.z - s * at.x + c * at.z, H.yaw, dt, foe ? foe.rig.spot('head', v2.clone()) : null); this.dress(P, dt, D?.element);
    if (D?.echo && dt > 0) { const fast = Math.hypot(...this.mv) > 4.5; if (fast || this.echo) (this.echo ||= new Echo(this, this.scene, ROSTER[this.who].trail[1])).update(dt, fast && this.seen); }
    this.face(dt, D);
  }
  // recorded motion: the clip moves the bones, tr says what the hands and the magic do meanwhile
  replay(mocap, id, t, dt, o, tr = {}) {
    this.t = t; this.time += dt; mocap.pose(this.rig, id, t, dt, { ...o, apart: this.cls !== 'staff' || tr.apart }); const on = list => (list || []).some(([a, b]) => t >= a && t < b), up = (list) => { for (const [a, b, s] of list || []) if (t >= a && t < b) return s * ss(a, a + 0.25, t); return 0; };
    const P = this.P = { hold: this.main && !on(tr.free) ? 1 : 0, holdL: this.off && !on(tr.freeL) ? 1 : 0, nock: on(tr.nock) ? 1 : 0, arrow: on(tr.nock) || on(tr.arrow) ? 1 : 0, b: [0, 1, 0], ...EXTRA, charge: up(tr.charge), palm: up(tr.palm), ward: up(tr.ward), circle: up(tr.circle) }; if (tr.grip) this.regrip(tr.grip); this.dress(P, dt); this.face(dt, tr);
  }
  // a recording made with one weapon and shown with ours: turn the weapon in the hand. grip: { main | off: [turn about hand x, y, z] }
  regrip(g) { for (const [k, r] of Object.entries(g)) { const S = k === 'main' ? this.rig.sword : this.rig.off; S.q.multiply(q1.setFromEuler(new THREE.Euler(...r))); S.dir.set(0, 1, 0).applyQuaternion(S.q); S.edge.set(0, 0, 1).applyQuaternion(S.q); } }
  hang(prop, id, held, S, dt, side) {                         // in the hand, or on the belt or back; changes hands without a jump
    const p = V(), q = Q(), rig = this.rig, k = this.size * ((prop === this.main ? this.kit.size : this.kit.offSize) || 1); if (held) { p.copy(S.pos); q.copy(S.q); } else { const [bone, o, y, z] = STOW[side === 'off' && id === 'knife' ? 'knifeL' : id], i = bone === 'root' ? 0 : rig.b(bone), T = (rig.B.thick || 1); q.copy(rig.rot[i]).multiply(basis(y, z, Q())); p.set(o[0] * k, o[1] * k, o[2] * k * T).applyQuaternion(rig.rot[i]).add(rig.pos[i]); }
    const h = (this.hands ||= {})[side] ||= { held, w: 1, p: p.clone(), q: q.clone() }; if (h.held !== held) { h.held = held; h.w = 0; h.p.copy(prop.group.position); h.q.copy(prop.group.quaternion); } h.w = min(1, h.w + dt / 0.10); const w = ss(0, 1, h.w); prop.group.position.copy(h.p).lerp(p, w); prop.group.quaternion.copy(h.q).slerp(q, w); prop.group.scale.setScalar(k); prop.group.visible = !this.empty[side] && this.seen;
  }
  dress(P, dt, element) {
    const rig = this.rig, k = this.size, fx = this.fx; this.seen = P.seen > 0.5; this.model.group.visible = this.seen; const K = this.kit;
    if (this.main) this.hang(this.main, K.main, P.hold > 0.5, rig.sword, dt, 'main'); if (this.off) this.hang(this.off, K.off, P.holdL > 0.5, rig.off, dt, 'off');
    if (this.quiver) { const i = rig.b('chest'), g = this.quiver.group; g.position.set(-0.10 * k, -0.02 * k, -0.17 * k * (rig.B.thick || 1)).applyQuaternion(rig.rot[i]).add(rig.pos[i]); g.quaternion.copy(rig.rot[i]).multiply(basis([-0.42, 0.90, -0.05], [0, 0, 1], q1)); g.scale.setScalar(k); g.visible = this.seen; }
    if (this.arrow) this.string(P, dt, k);
    // ribbons behind anything that cuts through the air
    [[this.main, 0], [this.off, 1]].forEach(([p, i]) => { if (!p || p.id === 'shield' || p.id === 'bow' && !this.def?.whack) return; const a = V(), b = V(), g = p.group; const L = p.length * g.scale.x; a.set(0, L * (p.id === 'staff' ? 0.5 : 0.25), 0).applyQuaternion(g.quaternion).add(g.position); b.set(0, L, 0).applyQuaternion(g.quaternion).add(g.position); const v = dt > 0 ? b.distanceTo(this.tips[i]) / dt : 0; this.tips[i].copy(b); if (dt > 0 && v > 6.5 && v < 90 && this.seen && !this.empty[i ? 'off' : 'main']) this.trails[i].push(a, b); });
    if (dt > 0) for (const t of this.trails) t.update(dt); this.magic(P, dt);
  }
  string(P, dt, k) {
    const rig = this.rig, bow = this.off, g = bow.group, bk = g.scale.x, h = rig.b('handR'), fd = v1.copy(rig.pos[h]).sub(rig.pos[rig.b('foreR')]).normalize(), tip = V().copy(rig.pos[h]).addScaledVector(fd, 0.082 * rig.B.hand), w = this.nk = P.holdL > 0.5 && P.nock > 0.5 ? min(1, (this.nk || 0) + dt * 11) : 0, inv = Q().copy(g.quaternion).invert();
    if (w > 0) { const p = tip.clone().sub(g.position).applyQuaternion(inv).divideScalar(bk); p.lerp(V(0, 0.02, -0.15), 1 - ss(0, 1, w)); if (p.length() > 0.9) p.setLength(0.9); bow.pull(p, dt); } else bow.pull(null, dt);
    const A = this.arrow.group; A.visible = P.arrow > 0.5 && this.seen; A.scale.setScalar(k); if (!A.visible) return; const from = w > 0 ? bow.nock.clone().multiplyScalar(bk).applyQuaternion(g.quaternion).add(g.position) : tip, rest = V(0.02, 0.035, 0).multiplyScalar(bk).applyQuaternion(g.quaternion).add(g.position), d = V().subVectors(rest, from).normalize();
    this.dirQ ||= Q(); this.dirQ.setFromUnitVectors(V(0, 1, 0), d); const free = Q().setFromUnitVectors(V(0, 1, 0), v3.set(...P.b).normalize().applyQuaternion(rig.rootQ)); A.position.copy(from); A.quaternion.copy(free).slerp(this.dirQ, ss(0, 1, w));
  }
  tip(out = V()) { if (this.kit.main !== 'staff') return this.palm(out); const g = this.main.group; return out.set(0, 0.618, 0).multiplyScalar(g.scale.x).applyQuaternion(g.quaternion).add(g.position); }
  palm(out = V(), side = 'L') { const r = this.rig, h = r.b('hand' + side), f = r.b('fore' + side); return out.subVectors(r.pos[h], r.pos[f]).normalize().multiplyScalar(0.20 * r.ka).add(r.pos[h]); }
  magic(P, dt) {
    if (!(dt > 0) || !this.el) return; const fx = this.fx, E = ELEMENT[this.el], r = this.rig, face = V(sin(r.yaw), 0, cos(r.yaw));
    for (const [s, x] of [[P.charge, this.tip()], [P.palm, this.palm()]]) if (s > 0.012) { orb(fx, x, this.el, s); if (Math.random() < 0.8) { const a = V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); fx.put(KIND.spark, x.clone().addScaledVector(a, 0.35 + s * 2.2), { v: a.multiplyScalar(-(0.35 + s * 2.2) / 0.20), size: 0.016, stretch: 0.05, life: 0.19, c: E.c[Math.random() < 0.5 ? 0 : 1] }); } }
    if (P.ward > 0.02) { const c = r.pos[r.b('chest')].clone().addScaledVector(face, 0.62), v = face.clone().multiplyScalar(1e-3); c.y -= 0.12; now(fx, KIND.ward, c, { v, size: P.ward, c: E.c[1] }); now(fx, KIND.rune, c.addScaledVector(face, -0.05), { v, size: 0.62 * P.ward, c: E.c[1] }, 0.5); }
    if (P.circle > 0.02) now(fx, KIND.rune, V(r.root.x, 0.035, r.root.z), { v: V(0, 1e-3, 0), size: 1.05, c: E.c[1] }, 0.17 * P.circle);
  }
  face(dt, D) { this.blink -= dt; let e = 'focus'; for (const [t, n] of D?.face || []) if (this.t >= t) e = n; if (this.blink < 0) { if (this.blink < -0.09) this.blink = 1.4 + Math.random() * 3.6; else if (e === 'focus' || e === 'calm' || e === 'smile') e = 'blink'; } this.model.look(e); }
  dispose() { this.echo?.dispose(); this.scene.remove(this.model.group, this.group); this.model.skeleton.dispose(); this.model.u.uPal.value.dispose(); for (const p of [this.off, this.arrow, this.quiver, this.main]) p?.dispose?.(); if (this.main && !this.main.dispose) this.main.u.uPal.value.dispose(); for (const t of this.trails) { this.scene.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh.material.dispose(); } }
}
