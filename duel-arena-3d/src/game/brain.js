// The computer fighter. It gets the same buttons as a player and sees the opponent with a delay,
// so it can be fooled by feints and rushed by fast weapons.
import { FRONT_SPOTS, LAST_STAND, PATCH } from './rules.js';
import { clamp, wrap } from './duel.js';

// react: seconds before it notices a strike. read: chance to pick the right answer. perfect: chance to time it.
// pace: seconds between its own attacks. The rest are chances from 0 to 1.
export const TEMPERS = {
  trainer: { react: 0.26, read: 0.42, perfect: 0.04, dodge: 0.08, pace: [1.5, 2.6], combo: 0.1,  feint: 0.0,  heart: 0.10, kick: 0.12, disarm: 0.05, learn: 0.3, smart: 0.45, careful: 0.7, punish: 0.35 },
  dwarf:   { react: 0.23, read: 0.60, perfect: 0.10, dodge: 0.05, pace: [1.1, 2.1], combo: 0.35, feint: 0.05, heart: 0.12, kick: 0.45, disarm: 0.12, learn: 0.5, smart: 0.6,  careful: 0.6, punish: 0.55 },
  elf:     { react: 0.19, read: 0.60, perfect: 0.14, dodge: 0.34, pace: [0.8, 1.7], combo: 0.5,  feint: 0.34, heart: 0.14, kick: 0.12, disarm: 0.10, learn: 0.6, smart: 0.75, careful: 0.8, punish: 0.7 },
  orc:     { react: 0.24, read: 0.70, perfect: 0.12, dodge: 0.08, pace: [0.5, 1.2], combo: 0.6,  feint: 0.12, heart: 0.16, kick: 0.40, disarm: 0.10, learn: 0.5, smart: 0.6,  careful: 0.51, punish: 0.85 },
  herald:  { react: 0.17, read: 0.76, perfect: 0.26, dodge: 0.24, pace: [0.6, 1.4], combo: 0.6,  feint: 0.38, heart: 0.20, kick: 0.30, disarm: 0.22, learn: 0.8, smart: 0.9,  careful: 0.6, punish: 0.9 },
};

export class Brain {
  constructor(duel, fighter, temper, random) {
    this.d = duel; this.f = fighter; this.t = temper; this.rnd = random || duel.random;
    this.seen = null; this.reply = null; this.follow = null;
    this.nextAttack = duel.time + 1.2 + this.rnd(); this.turnAt = 0; this.side = this.rnd() < 0.5 ? -1 : 1;
    this.guardAt = 0; this.guardSpot = 'heart'; this.guardOn = false;
    this.memory = Object.fromEntries(FRONT_SPOTS.map(s => [s, 0]));
    this.flee = 0; this.feintLeft = 0; this.foeGuardSince = 0; this.wantKick = false;
  }
  chance(p) { return this.rnd() < p; }
  between(a, b) { return a + (b - a) * this.rnd(); }
  pick(weights) {
    let sum = 0; for (const k in weights) sum += Math.max(0, weights[k]);
    let r = this.rnd() * sum;
    for (const k in weights) { r -= Math.max(0, weights[k]); if (r <= 0) return k; }
    return 'heart';
  }

  chooseTarget() {
    const foe = this.f.foe, w = {};
    const open = ['stagger', 'hurt', 'grab', 'patch'].includes(foe.act.name);
    for (const s of FRONT_SPOTS) {
      w[s] = s === 'heart' ? 6 * this.t.heart * (open && foe.act.why === 'perfect' ? 5 : 1) : s === 'head' ? 1.1 : 1;
      if (foe.guard.on && foe.guard.spot === s) w[s] *= 1 - this.t.smart;
      if (s === this.lastSpot) w[s] *= 0.45;
    }
    return (this.lastSpot = this.pick(w));
  }

  update() {
    const { d, f, t } = this, foe = f.foe, i = f.input, now = d.time;
    i.mx = 0; i.mz = 0; i.sprint = false; i.patch = false; i.guard = false;
    if (d.over || f.dead) return;
    const far = f.weapon.far?.keep ? f.weapon.far : null, dist = d.dist(), reach = d.reach(f, f.weapon.reach), foeReach = d.reach(foe, foe.weapon.reach);

    // ---- notice what the opponent starts, after a delay
    if (foe.act !== this.seen) {
      this.seen = foe.act;
      if (foe.act.name === 'strike') {
        this.memory[foe.act.aim] = this.memory[foe.act.aim] * 0.8 + 1;
        const slow = 1.15 - 0.15 * f.tired;
        this.reply = { act: foe.act, at: now + t.react * this.between(0.85, 1.25) * slow, spot: foe.act.aim };
      } else if (foe.act.name === 'kick' && this.chance(t.dodge)) this.reply = { act: foe.act, at: now + t.react, dodge: true };
    }
    if (foe.guard.on) this.foeGuardSince ||= now; else this.foeGuardSince = 0;

    // ---- answer a strike
    if (this.reply && now >= this.reply.at) {
      const r = this.reply;
      if (!r.how) {
        const mayDodge = f.stamina > f.maxStamina * 0.2;
        if (r.dodge || (mayDodge && this.chance(t.dodge * (f.armed ? 1 : 2.4)))) r.how = 'dodge';
        else if (this.chance(t.read)) r.how = this.chance(t.perfect) ? 'perfect' : 'guard';
        else r.how = this.chance(0.5) ? 'wrong' : 'none';
        if (r.how === 'wrong') r.spot = FRONT_SPOTS[Math.floor(this.rnd() * 6)];
        r.hold = now + this.between(0.45, 0.75);
      }
      const shot = r.act.far, eta = d.eta(foe), live = shot ? eta < 9 : foe.act === r.act && !foe.act.landed;
      if (shot && live) r.hold = now + 0.2;
      if (r.how === 'dodge' && shot && live && eta > 0.2) { /* the arrow is not here yet */ }
      else if (r.how === 'dodge') {
        if (live && (shot || dist < foeReach + 0.7)) { i.mx = this.side; i.mz = this.chance(0.25) ? -1 : 0; f.press('dodge'); if (i.mz) i.mx = 0; }
        this.reply = null; if (i.mx || i.mz) return;
      } else if (r.how === 'none' || now > r.hold || (!shot && foe.act.landed && now > r.at + 0.15) || (shot && !live)) this.reply = null;
      else if (r.how !== 'perfect' || !live || (shot ? eta : foe.act.wind - foe.act.t) < 0.15) { i.aim = r.spot; i.guard = true; if (shot && !far) i.mz = 1; else this.circle(i, dist, reach, 0.25); return; }
    }

    // ---- keep a chain or a feint going
    if (f.act.name === 'strike') {
      if (this.feintLeft && !f.act.landed && f.act.t > f.act.wind * this.feintLeft) {
        this.feintLeft = 0; i.guard = true; this.follow = { at: now + 0.02, spot: this.chooseTarget() }; return;
      }
      if (f.act.landed && this.combo === undefined) this.combo = f.act.result !== 'whiff' && this.chance(t.combo * (0.4 + 0.6 * f.tired)) && f.chain < 2;
      if (f.act.landed && this.combo && !f.buffer) { i.aim = this.chooseTarget(); f.press('strike'); }
      return;
    }
    this.combo = undefined;
    if (this.follow && now >= this.follow.at) { i.aim = this.follow.spot; f.press('strike'); if (f.act.name !== 'feint') this.follow = null; return; }
    if (f.busy && f.act.name !== 'patch' && f.act.name !== 'feint') return;

    // ---- lost sword: go and get it
    if (!f.armed) {
      if (f.sword) {
        const y = Math.atan2(f.sword.x - f.x, f.sword.z - f.z) - d.toFoe(f), far = Math.hypot(f.sword.x - f.x, f.sword.z - f.z);
        i.mx = -Math.sin(y); i.mz = Math.cos(y); i.sprint = far > 1.2 && f.stamina > 15;
        if (dist < 1.4 && Math.cos(y) > 0.5 && this.chance(0.02)) f.press(this.chance(0.5) ? 'kick' : 'strike');
      }
      return;
    }

    // ---- bleeding: get away and patch up
    const out = f.last.active ? f.last.left : f.bleedOut;
    const worried = f.bandages > 0 && (f.last.active ? out > PATCH.time + 0.6 && this.t.careful > 0.5 : out < 26 * t.careful || (f.wounds.length > 1 && t.careful > 0.5));
    if (f.act.name === 'patch') { i.patch = dist > foeReach + 0.35 || f.act.t > f.act.dur * 0.72; if (i.patch) return; }
    if (worried && (foe.act.name === 'stagger' || !foe.armed) && dist > 2.2) { i.patch = true; return; }
    if (worried && now > this.flee + 6) this.flee = now;
    if (worried && now < this.flee + 2.6) {
      if (dist > 4.6) { i.patch = true; return; }
      const r = Math.hypot(f.x, f.z), inward = wrap(Math.atan2(-f.x, -f.z) - d.toFoe(f));
      i.mz = -1; i.mx = r > 6.5 ? -Math.sign(Math.sin(inward)) || this.side : this.side * 0.5; i.sprint = f.stamina > 20;
      return;
    }

    // ---- opponent burning through a last stand: careful fighters let it fizzle
    if (foe.last.active && this.t.careful > 0.5 && !f.last.active) {
      if (dist < 4.4) { i.mz = -1; i.mx = this.side * 0.7; }
      if (dist < foeReach + 0.5) { i.guard = true; i.aim = this.guess(now); }
      if (foe.act.name === 'patch') this.rush(i, dist, reach);
      return;
    }

    // ---- take openings
    const open = foe.act.name === 'patch' || foe.act.name === 'grab' || foe.act.name === 'hurt' ||
      (foe.act.name === 'stagger' && foe.act.why !== 'clash') || (foe.act.landed && foe.act.result !== 'hit');
    if (foe.act.name === 'patch') return this.rush(i, dist, reach);
    if (open && this.openSeen !== foe.act) { this.openSeen = foe.act; this.punish = this.chance(t.punish) ? now + t.react * 0.7 : 0; }
    if (open && this.punish && now > this.punish && f.stamina > 14) {
      if (dist < (far ? far.range : reach + 0.2)) { i.aim = this.chooseTarget(); f.press('strike'); this.punish = 0; this.nextAttack = now + this.between(...t.pace); return; }
      if (dist < reach + 1.3) { i.mz = 1; return; }
    }
    // a foe who hides behind the guard gets kicked or disarmed
    if (this.foeGuardSince && now - this.foeGuardSince > 1.1 && dist < reach + 0.4 && f.stamina > 25) {
      this.foeGuardSince = now;
      const r = this.rnd(); if (r < t.kick) this.wantKick = now + 0.8; else if (r < t.kick + t.disarm) { f.press('disarm'); return; }
    }
    if (this.wantKick && now < this.wantKick) { if (dist < 1.5) { f.press('kick'); this.wantKick = 0; } else i.mz = 1; return; }

    // ---- bow and staff: keep the distance, get away when somebody comes close, take the slow strong shot when there is time for it
    if (far && dist < far.from + 0.5 && now > (this.away || 0) && f.stamina > 18) {
      this.away = now + this.between(0.9, 1.8); const r = this.rnd(), wall = Math.hypot(f.x, f.z) > 7.4;
      if (r < 0.5) { i.mx = wall || this.chance(0.5) ? this.side : 0; i.mz = i.mx ? 0 : -1; f.press('dodge'); return; }
      if (r < 0.72 && dist < 1.6) { f.press('kick'); return; }
      if (dist < reach + 0.2) { i.aim = this.chooseTarget(); f.press('strike'); return; }
    }
    if (far && now > this.nextAttack && dist > far.from && (f.tired > 0.28 || f.last.active)) {
      i.aim = this.chooseTarget(); f.press(dist > 4.2 && f.tired > 0.5 && this.chance(0.28) ? 'disarm' : 'strike'); this.feintLeft = this.chance(t.feint * 0.5) ? 0.55 : 0; this.nextAttack = now + this.between(...t.pace) * (f.last.active ? 0.35 : 0.8); return;
    }
    // ---- start an attack when the time has come and there is breath for it
    const eager = f.last.active ? 0.35 : 1;
    if (now > this.nextAttack && (f.tired > 0.3 || f.last.active)) {
      if (dist <= reach + 0.35) {
        i.aim = this.chooseTarget(); f.press('strike');
        this.feintLeft = this.chance(t.feint) && f.tired > 0.4 ? this.between(0.42, 0.62) : 0;
        this.nextAttack = now + this.between(...t.pace) * eager; return;
      }
      i.mz = 1; if (dist > 5.5) i.sprint = true; return;
    }
    this.circle(i, dist, reach, 1);
    if (dist < foeReach + 0.7 && f.stamina > 12) { i.guard = this.guardNow(now); i.aim = this.guess(now); }
  }

  rush(i, dist, reach) {
    if (dist < reach + 0.15 || this.f.weapon.far?.keep) { i.aim = this.chooseTarget(); this.f.press('strike'); } else { i.mz = 1; i.sprint = dist > reach + 0.8; }
  }
  guardNow(now) {
    if (now > this.guardUntil || this.guardUntil === undefined) { this.guardOn = this.chance(0.35 + this.t.read * 0.55); this.guardUntil = now + this.between(0.5, 1.3); }
    return this.guardOn;
  }
  guess(now) {                                 // where it expects the next strike: mostly the heart, plus what you hit a lot
    if (now > this.guardAt) {
      this.guardAt = now + this.between(0.6, 1.4);
      const w = {}; for (const s of FRONT_SPOTS) w[s] = (s === 'heart' ? 2.2 : 0.7) + this.memory[s] * 2.2 * this.t.learn;
      this.guardSpot = this.pick(w);
    }
    return this.guardSpot;
  }
  circle(i, dist, reach, k) {
    const now = this.d.time, f = this.f;
    if (now > this.turnAt) { this.turnAt = now + this.between(0.8, 2.4); if (this.chance(0.45)) this.side *= -1; this.idle = this.chance(0.3); }
    const far = f.weapon.far;
    if (far?.keep) {                             // stay at shooting distance, and slide along the wall instead of backing into it
      const r = Math.hypot(f.x, f.z), wall = r > 7.2; i.mx = this.idle && !wall ? 0 : this.side * k; i.mz = dist > far.keep + 1.4 ? 1 : dist < far.keep - 0.8 ? wall ? -0.2 : -1 : 0;
      if (wall && dist < far.keep) { const y = wrap(Math.atan2(-f.x, -f.z) - this.d.toFoe(f)); i.mx = -Math.sign(Math.sin(y)) || 1; if (dist < 3.4 && f.stamina > 25) i.sprint = true; } return;
    }
    const want = reach + 0.45;
    i.mx = this.idle ? 0 : this.side * k;
    i.mz = dist > want + 0.35 ? 1 : dist < want - 0.5 ? -0.8 : 0;
    if (dist > (f.foe.weapon.far?.keep ? 3.4 : 6)) i.sprint = i.mz > 0 && f.stamina > 20;
    i.mx = clamp(i.mx, -1, 1);
  }
}
