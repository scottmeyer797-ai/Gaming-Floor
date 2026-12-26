// A fighter with bow, two knives, staff, or sword and shield. The class moves (classes.js, classes2.js) are stretched so that
// the frame of the blow lands exactly when the rules say it lands; everything else the body does is shared with the sword fighters.
import * as THREE from 'three';
import { Actor } from './actor.js'; import { Prop } from './arms.js'; import { Sword } from './weapons.js'; import { KIT, Puppet, clip, layOn } from './puppet.js'; import * as M from './poses.js'; import { bow } from './classes.js'; import { knife, mage, shield } from './classes2.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v1 = V(), q1 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), { min, max } = Math;
export const ARMED = ['bow', 'knife', 'staff', 'shield'];
// cut name from the rules: [move, second it starts from, second of the blow, second it ends]
const A = (m, from, hit, out) => ({ m: m.anime, from, hit, out }), O = (m, from, hit, out) => ({ m: m.ours, from, hit, out });
const CUTS = {
  bow: { shot: A(bow.shot, 0.15, 1.37, 2.3), quick: A(bow.quick, 0.36, 0.505, 0.60), moving: A(bow.leap, 0.15, 1.17, 2.0), charge: A(bow.charge, 0.05, 1.97, 2.75), near: A(bow.melee, 0.40, 0.85, 1.5) },
  knife: { slash: A(knife.slash, 0.57, 0.78, 1.45), slash2: A(knife.slash, 0.12, 0.52, 0.58), cross: A(knife.flurry, 0.94, 1.29, 1.95), lunge: A(knife.lunge, 0.12, 0.86, 1.65), plunge: A(knife.plunge, 0.12, 1.07, 1.75), low: A(knife.parry, 0.60, 0.97, 1.6), back: A(knife.back, 0.72, 0.86, 1.8), shot: A(knife.throw, 0.10, 0.65, 1.6), quick: O(knife.throw, 0.20, 0.70, 1.15), moving: A(knife.throw, 0.10, 0.65, 1.6) },
  staff: { shot: A(mage.bolt, 0, 0.87, 1.45), quick: A(mage.hand, 0.38, 0.625, 0.70), moving: A(mage.hand, 0.12, 0.365, 0.50), charge: A(mage.charge, 0, 2.06, 2.7), slam: A(mage.slam, 0, 0.84, 1.7), near: A(mage.strike, 0.24, 0.79, 1.4) },
  shield: { slash: A(shield.cut, 0.60, 0.84, 1.5), slash2: A(shield.cut, 0.12, 0.56, 0.62), bash: A(shield.bash, 0.12, 0.55, 1.2), lunge: A(shield.thrust, 0.12, 0.75, 1.25), low: A(shield.parry, 0.60, 0.97, 1.6), kick: O(shield.bash, 0.20, 0.67, 1.0) },
};
const SET = { bow, knife, staff: mage, shield }, BACK = { bow: [bow.dodge.anime, 0.36, 1.5], knife: [knife.dodge.anime, 0.34, 1.6], staff: [mage.dodge.anime, 0.42, 1.3] };
const HOLD = { bow: [bow.melee.anime, 0.34], knife: [knife.parry.anime, 0.55], staff: [mage.ward.anime, 1.2], shield: [shield.block.ours, 0.5] };   // the still picture a guard is built from
const LIFT = { head: [0, 0.20, -0.02], heart: [0, 0, 0], left: [0.10, -0.06, 0], right: [-0.12, -0.06, 0], lthigh: [0.08, -0.24, -0.16], rthigh: [-0.10, -0.24, -0.16] };
const inert = { pts: [], push() {}, update() {} };

export class Armed extends Actor {
  constructor(asset, fighter, scene, o = {}) {
    super(asset, fighter, scene, { ...o, live: false, sword: { group: new THREE.Group() } }); const cls = this.cls = fighter.weaponId, K = this.kit = KIT[cls], who = this.who = asset.meta.name; scene.remove(this.sword.group);
    this.size = this.rig.ka; this.main = K.main === 'sword' ? new Sword({ blade: 0.95 }, 'arm', who) : K.main ? new Prop(K.main, who) : null; this.off = K.off ? new Prop(K.off, who) : null; if (K.off === 'bow') this.arrow = new Prop('arrow', who); if (K.quiver) this.quiver = new Prop('quiver', who);
    this.sword = this.main || this.off; this.others = [this.off, this.arrow, this.quiver].filter(p => p && p !== this.sword); for (const p of [this.sword, ...this.others]) scene.add(p.group);
    const kind = cls === 'bow' ? 'arrow' : cls === 'knife' ? 'knife' : null; this.shots = kind ? Array.from({ length: 6 }, () => { const p = new Prop(kind, who); p.group.visible = false; p.kept = true; scene.add(p.group); return p; }) : [];
    this.props = [...this.others, ...this.shots].map(p => p.group); this.fx = o.fx; this.el = o.element || 'fire'; this.trails = [inert, inert]; this.tips = [V(), V()]; this.empty = {}; this.seen = 1; this.hands = {}; this.lq = null;
  }
  dispose() { for (const p of [...this.others, ...this.shots]) p.dispose(); const s = this.sword; super.dispose(); if (s.dispose) for (const m of s.mats) m.dispose(); }
  // a class move laid over standing or walking
  over(c, t, mv, w = 1, walk) { const f = this.f, C = clip(c, M.STANCE[this.cls]), K = C.at(M.clamp(t, 0, C.dur)), P = M.idle(f, this.time, walk ? mv : [0, 0], this.rig.gait), loco = P.loco; layOn(P, K, C.base, w); P.loco = walk ? loco : 0; P.stay = !!walk; return P; }
  choose(foe) {
    const f = this.f, a = f.act, s = Math.sin(f.yaw), c = Math.cos(f.yaw), mv = [f.vx * c - f.vz * s, f.vx * s + f.vz * c], speed = Math.hypot(...mv), S = SET[this.cls], set = CUTS[this.cls]; let P;
    const X = a.name === 'strike' ? set[a.cut] || set.slash || set.shot : a.name === 'kick' ? set.kick : null;
    if (X) {
      const rest = max(0.05, a.dur - a.wind), t = a.t < a.wind ? X.from + (X.hit - X.from) * (a.t / a.wind) : X.hit + (a.t - a.wind) * min(1.9, max(0.35, (X.out - X.hit) / rest));
      P = this.over(X.m, t, mv, 1, !!a.far && speed > 0.4 && !(a.cut === 'moving')); if (a.name === 'strike' && a.far && this.cls === 'knife') this.empty.main = a.landed && a.t < a.wind + 0.32; P.clipT = t;
    } else if (a.name === 'dodge' && a.kind === 'back' && BACK[this.cls]) { const [m, from, to] = BACK[this.cls]; P = this.over(m, from + (to - from) * a.t / a.dur, mv); }
    else if (['idle', 'recoil', 'feint'].includes(a.name) && f.armed) {
      if (f.winT !== undefined) P = this.over(S.win.anime, f.winT, mv);
      else if (this.ready < 1) P = this.over(S.draw.anime, 0.1 + M.clamp((this.ready - 0.05) / 0.9, 0, 1) * 1.7, mv);
      else if (f.guard.on || a.name === 'recoil') {
        const [m, t] = HOLD[this.cls]; P = this.over(m, t, mv, 1, true); const L = LIFT[f.guard.spot] || LIFT.heart, k = this.kit.off ? [P.l, P.g] : [P.g, P.l]; for (let i = 0; i < 3; i++) { if (i < 2) k[0][i] += L[i]; if (this.cls !== 'shield' && i < 2) k[1][i] += L[i]; } P.hip[1] += L[2]; P.chestR[1] -= L[2] * 0.8; P.up = 0; P.tumble = 0;
      } else P = this.over(S.stand.anime, this.time % clip(S.stand.anime, M.STANCE[this.cls]).dur, mv, 1 - M.clamp(speed / 1.4, 0, 1), true);
    } else {
      P = super.choose(foe); P.nock = P.arrow = 0; P.charge = P.palm = P.ward = P.circle = 0; P.seen = 1; P.holdL = this.off && this.off !== this.sword ? f.armed || this.cls === 'shield' ? 1 : 0 : this.cls === 'bow' && f.armed ? 1 : 0; if (a.name === 'patch' && this.cls !== 'bow') P.holdL = 0;
    }
    if (this.cls === 'bow') P.hold = 0; if (!f.armed && this.cls === 'bow') P.holdL = 0;
    return P;
  }
  // the left weapon turns smoothly from one move to the next
  weight(P, dt) {
    super.weight(P, dt); if (!this.off) return; const y = v1.set(...P.lb).normalize().clone(), z = V(...P.le); z.addScaledVector(y, -y.dot(z)).normalize(); q1.setFromRotationMatrix(m4.makeBasis(V().crossVectors(y, z), y, z)); if (!this.lq) this.lq = q1.clone(); else if (dt > 0) this.lq.slerp(q1, 1 - Math.exp(-dt * 34)); v1.set(0, 1, 0).applyQuaternion(this.lq); P.lb = [v1.x, v1.y, v1.z]; v1.set(0, 0, 1).applyQuaternion(this.lq); P.le = [v1.x, v1.y, v1.z];
  }
  placeSword(P, dt) {
    const f = this.f, held = this.cls === 'bow' ? P.holdL > 0.5 : P.hold > 0.5, away = !f.armed || f.act.name === 'dead' || f.act.name === 'grab'; this.away = away; if (away) super.placeSword({ hold: 0 }, dt); else this.ground = null; void held;
    if (P.charge === undefined) { P.charge = P.palm = P.ward = P.circle = 0; P.seen = 1; } this.dress(P, dt); for (const p of [this.sword, this.off]) p?.u && p.u.uAura.value.copy(this.model.u.uAura.value); if (this.arrow && away) this.arrow.group.visible = false;
  }
  hang(prop, id, held, S, dt, side) { if (prop === this.sword && this.away) { if (this.hands[side]) this.hands[side] = null; return; } Puppet.prototype.hang.call(this, prop, id, held, S, dt, side); }
  bladeEnds(a, b) {
    const f = this.f; if (this.cls === 'shield' && f.guard.on || this.cls === 'staff' && f.guard.on) { const p = this.cls === 'shield' ? a.set(0, 0.05, 0.09).applyQuaternion(this.off.group.quaternion).add(this.off.group.position) : a.copy(this.rig.spot('heart', v1)).addScaledVector(v1.set(Math.sin(f.yaw), 0, Math.cos(f.yaw)), 0.5); b.copy(p); b.y += 0.35; a.y -= 0.15; return; }
    this.ends(this.sword, a, b);
  }
  ends(p, a, b) { const g = p.group, L = p.length * g.scale.x; a.set(0, L * (p.id === 'staff' ? 0.45 : 0.28), 0).applyQuaternion(g.quaternion).add(g.position); b.set(0, L, 0).applyQuaternion(g.quaternion).add(g.position); }
  offEnds(a, b) { if (this.cls !== 'knife') return false; this.ends(this.off, a, b); return true; }
  // where a shot leaves from, and the point of the arrow on the string
  muzzle(cut, out = V()) { if (this.cls === 'bow') { const g = this.off.group; return out.set(0.02, 0.035, -0.12).multiplyScalar(this.size).applyQuaternion(g.quaternion).add(g.position); } return this.cls === 'staff' && cut !== 'quick' && cut !== 'moving' ? this.tip(out) : this.palm(out, this.cls === 'knife' ? 'R' : 'L'); }
}
for (const n of ['dress', 'string', 'tip', 'palm', 'magic']) Armed.prototype[n] = Puppet.prototype[n];
