// The fight itself: plain rules, no graphics. The screen only draws what happens here,
// so the same code can be tested by letting two computer fighters duel thousands of times.
import {
  STAR, SPOT_RULES, WEAPONS, RACES, RING, MOVE, DODGES, STAMINA, GUARD, DISARM, KICK, PUNCH,
  BLEED, PATCH, THIGH_SLOW, LAST_STAND, LEVEL_EDGE, CLASH_WINDOW, BUFFER, FLAIR, BODY } from './rules.js';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
export function seeded(seed) {           // small repeatable random generator
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const BEHIND = 2.0;                      // radians off the defender's front that count as "behind"

export class Fighter {
  constructor(o) {
    this.name = o.name || 'Fighter'; this.style = o.style || '';
    this.raceId = o.race || 'human'; this.race = RACES[this.raceId];
    this.weaponId = o.weapon || 'long'; this.weapon = WEAPONS[this.weaponId];
    this.level = o.level || 10;
    this.tell = o.tell || 1;             // >1: slower, easier to read strikes (computer fighters)
    this.maxBlood = this.race.blood; this.blood = this.maxBlood;
    this.maxStamina = this.race.stamina; this.stamina = this.maxStamina;
    this.edge = 100;                     // blade durability
    this.bandages = o.bandages ?? PATCH.bandages;
    this.wounds = [];
    this.armor = { heart: 1, ...(o.armor || {}) };
    this.maxArmor = { ...this.armor };
    this.armed = true; this.sword = null;
    this.last = { active: false, used: o.noLastStand || false, left: 0 };
    this.x = 0; this.z = 0; this.vx = 0; this.vz = 0; this.px = 0; this.pz = 0; this.yaw = 0;
    this.act = { name: 'idle', t: 0, dur: 0 };
    this.chain = 0;
    this.guard = { on: false, spot: 'heart', ready: 0, down: -9, clean: true };
    this.input = { mx: 0, mz: 0, aim: 'heart', guard: false, sprint: false, patch: false };
    this.held = {}; this.buffer = null; this.spent = -9;
    this.stats = { strikes: 0, landed: 0, blocked: 0, perfect: 0, dodged: 0, taken: 0, disarms: 0 };
  }
  press(name) { this.buffer = { name, until: this.now + BUFFER }; }
  get dead() { return this.act.name === 'dead'; }
  get tired() { return this.stamina / this.maxStamina; }
  get busy() { return this.act.name !== 'idle'; }
  get bleedRate() {
    if (this.last.active || !this.wounds.length) return 0;
    const sum = this.wounds.reduce((s, w) => s + w.bleed, 0);
    return BLEED.base * Math.pow(sum, BLEED.power) * this.race.bleed;
  }
  get bleedOut() { const r = this.bleedRate; return r > 0 ? this.blood / r : Infinity; }
  woundsAt(spot) { return this.wounds.filter(w => w.spot === spot).length; }
}

export class Duel {
  constructor(a, b, opts = {}) {
    this.f = [new Fighter(a), new Fighter(b)];
    this.random = opts.random || seeded(opts.seed ?? 1);
    this.time = 0; this.events = []; this.shots = []; this.shotId = 0; this.over = false; this.winner = null; this.cause = null;
    this.immortal = opts.immortal || null;        // lessons: these fighters cannot die
    const gap = opts.gap ?? 2.6;
    this.f[0].z = -gap; this.f[1].z = gap; this.f[1].yaw = Math.PI;
    this.f.forEach((f, i) => { f.id = i; f.now = 0; f.foe = this.f[1 - i]; });
  }
  say(type, by, extra) { this.events.push({ type, by: by.id, t: this.time, ...(this.arriving && { shot: this.arriving }), ...extra }); }
  takeEvents() { const e = this.events; this.events = []; return e; }

  // ---- numbers that depend on the fighter's state
  edgeOver(f) { return clamp((f.level - f.foe.level) * LEVEL_EDGE.per, -LEVEL_EDGE.cap, LEVEL_EDGE.cap); }
  freshness(f) { return f.tired >= STAMINA.slowBelow ? 1 : lerp(STAMINA.slowest, 1, f.tired / STAMINA.slowBelow); }
  speed(f) { return f.race.speed * (1 + this.edgeOver(f) / 2) * this.freshness(f) * (f.last.active ? LAST_STAND.speed : 1); }
  power(f) { return f.race.power * (1 + this.edgeOver(f)) * (f.last.active ? LAST_STAND.power : 1); }
  walk(f) {
    const legs = Math.max(0.5, 1 - THIGH_SLOW * (f.woundsAt('lthigh') + f.woundsAt('rthigh')));
    return f.race.feet * lerp(0.8, 1, this.freshness(f)) * legs * (f.last.active ? LAST_STAND.speed : 1);
  }
  reach(f, base) { return base + f.race.reach + f.foe.race.target; }
  dist() { const [a, b] = this.f; return Math.hypot(a.x - b.x, a.z - b.z); }
  toFoe(f) { return Math.atan2(f.foe.x - f.x, f.foe.z - f.z); }
  // how far round the defender's back the attacker stands (0 = in front, PI = behind)
  flank(att) { const d = att.foe; return Math.abs(wrap(Math.atan2(att.x - d.x, att.z - d.z) - d.yaw)); }
  isBehind(att) { return this.flank(att) > BEHIND; }
  slipChance(f) { const t = 1 - f.tired; return GUARD.slipFresh + (GUARD.slipTired - GUARD.slipFresh) * t * t; }
  disarmChance(f) { return lerp(DISARM.tired, DISARM.fresh, clamp((f.stamina - STAMINA.floor) / (f.maxStamina - STAMINA.floor), 0, 1)); }
  spend(f, n) {
    if (f.last.active) n *= 0.35;
    f.stamina = Math.max(STAMINA.floor, f.stamina - n); f.spent = this.time;
  }
  guarding(f, spot) { return f.guard.on && this.time >= f.guard.ready && (f.guard.spot === spot || !!f.weapon.wide && BODY.includes(spot) && BODY.includes(f.guard.spot)); }
  // too far away for the blade: this strike is a shot, a throw or a spell
  far(f) { const w = f.weapon.far; return f.armed && w && this.dist() > w.from ? w : null; }
  // the shot of this fighter that is still in the air, and the seconds until a strike or shot arrives
  flying(f) { return this.shots.find(s => s.by === f); }
  eta(f) { const a = f.act, s = this.flying(f); return s ? s.at - this.time : a.name === 'strike' && !a.landed ? a.wind - a.t + (a.far ? this.dist() / f.weapon.far.speed : 0) : Infinity; }

  // ---- one step of the fight
  step(dt) {
    if (this.over) { this.time += dt; for (const f of this.f) { f.now = this.time; f.act.t += dt; this.drift(f, dt); } return; }
    this.time += dt;
    for (const f of this.f) { f.now = this.time; this.control(f, dt); }
    for (const f of this.f) this.advance(f, dt);
    for (const f of this.f) this.body(f, dt);
    this.arrivals();
    this.separate();
  }

  start(f, name, dur, extra) { f.act = { name, t: 0, dur, ...extra }; if (name !== 'strike' && name !== 'idle') f.chain = 0; }

  control(f, dt) {
    const i = f.input, a = f.act;
    if (f.dead) return;
    const pressedGuard = i.guard && !f.held.guard; f.held.guard = i.guard;
    // raising the guard while winding up pulls the strike back: a feint (decided)
    if (a.name === 'strike' && !a.landed && pressedGuard && a.t < a.wind * 0.74) {
      this.spend(f, STAMINA.feint); this.say('feint', f, { spot: a.spot });
      this.start(f, 'feint', 0.1);
    }
    const free = f.act.name === 'idle';
    const mayGuard = f.armed && (free || f.act.name === 'feint') && !(i.sprint && (i.mx || i.mz));
    if (i.guard && mayGuard) {
      if (!f.guard.on) {
        f.guard = { on: true, spot: i.aim, ready: this.time + GUARD.raise, down: f.guard.down, clean: this.time - f.guard.down > 0.32 };
        this.say('guard', f, { spot: i.aim });
      } else if (f.guard.spot !== i.aim) {
        f.guard.spot = i.aim; f.guard.ready = this.time + f.weapon.guardMove / this.speed(f);
        this.say('guard', f, { spot: i.aim, moved: true });
      }
    } else if (f.guard.on) { f.guard.on = false; f.guard.down = this.time; }

    if (a.name === 'patch' && !i.patch) this.start(f, 'idle', 0);
    if (free && i.patch && f.bandages > 0 && (f.wounds.length || f.last.active)) {
      this.start(f, 'patch', PATCH.time); this.say('patchStart', f);
    }
    const b = f.buffer;
    if (b && this.time > b.until) f.buffer = null;
    else if (b && this.canStart(f, b.name)) { f.buffer = null; this.begin(f, b.name); }
    if (f.act.name === 'idle' && !f.armed && f.sword && this.time > f.sword.landAt &&
        Math.hypot(f.x - f.sword.x, f.z - f.sword.z) < 0.85) {
      this.start(f, 'grab', 0.34); this.say('grab', f);
    }
  }

  canStart(f, name) {
    const a = f.act;
    if (a.name === 'idle') return true;
    if (a.name === 'feint') return name !== 'dodge' || a.t > 0.05;
    if (a.name === 'patch') return name === 'dodge' || name === 'strike' || name === 'kick';
    // chaining: a strike that touched something lets the next one start halfway through the recovery
    if (a.name === 'strike' && a.landed) {
      const part = (a.t - a.wind) / Math.max(0.01, a.dur - a.wind);
      if (name === 'strike') return part > (a.result === 'whiff' || a.result === 'evade' ? 0.85 : f.style === 'anime' ? 0.22 : 0.5);
      return part > 0.6;
    }
    if (a.name === 'punch' && a.landed) return true;
    if (a.name === 'dodge') return a.t > a.dur * 0.78;
    return false;
  }

  begin(f, name) {
    const i = f.input;
    if (name === 'strike') return f.armed ? this.strike(f, i.aim) : this.punch(f, i.aim);
    if (name === 'kick') {
      this.spend(f, STAMINA.kick);
      this.start(f, 'kick', 0, { wind: KICK.windup * Math.sqrt(f.tell) / this.speed(f) });
      f.act.dur = f.act.wind + KICK.recover / this.speed(f); return this.say('kick', f);
    }
    if (name === 'disarm') {
      if (!f.armed) return this.punch(f, i.aim);
      if (this.far(f)?.big) return this.strike(f, i.aim, true);
      this.spend(f, STAMINA.disarm);
      this.start(f, 'disarm', 0, { wind: DISARM.windup * f.weapon.windup / 0.34 * Math.sqrt(f.tell) / this.speed(f) });
      f.act.dur = f.act.wind + DISARM.recover / this.speed(f); return this.say('disarmTry', f);
    }
    if (name === 'dodge') return this.dodge(f);
  }

  strike(f, aim, big) {
    const far = this.far(f); if (far) return this.shoot(f, aim, far, big);
    const chained = f.act.name === 'strike' && f.act.result !== 'whiff' ? f.chain + 1 : 0;
    const spot = this.isBehind(f) ? 'back' : aim, r = SPOT_RULES[spot], sp = this.speed(f);
    const wind = f.weapon.windup * r.wind * f.tell * (f.style !== 'anime' ? chained ? 0.88 : 1 : !chained ? FLAIR.wind : chained > 2 ? FLAIR.last : FLAIR.chain) / sp;
    this.spend(f, f.weapon.cost * (1 + 0.12 * chained));
    const cut = this.chooseCut(f, spot, chained);
    this.start(f, 'strike', wind + f.weapon.recover * (f.style === 'anime' ? FLAIR.recover : 1) / sp, { wind, spot, aim, cut, landed: false, result: null });
    f.chain = chained; f.stats.strikes++;
    this.say('windup', f, { spot, wind });
  }
  shoot(f, aim, far, big) {
    const chained = !big && f.act.name === 'strike' && f.act.far ? f.chain + 1 : 0, w = big ? { ...far, ...far.big } : far, sp = this.speed(f), from = f.act;
    const wind = w.windup * SPOT_RULES[aim].wind * f.tell * (chained ? 0.68 : 1) / sp, low = aim === 'lthigh' || aim === 'rthigh';
    const cut = big ? 'charge' : f.running || from.name === 'dodge' ? 'moving' : far.kind === 'bolt' && low ? 'slam' : chained ? 'quick' : 'shot';
    this.spend(f, w.cost * (1 + 0.12 * chained));
    this.start(f, 'strike', wind + w.recover / sp, { wind, spot: aim, aim, cut, far: true, big: !!big, shot: w, landed: false, result: null });
    f.chain = chained; f.stats.strikes++; this.say('windup', f, { spot: aim, wind, far: true, big: !!big });
  }
  loose(f) {
    const a = f.act, fly = this.dist() / a.shot.speed; a.result = 'shot';
    if (Math.abs(wrap(this.toFoe(f) - f.yaw)) > 0.7) { a.result = 'whiff'; return this.say('whiff', f, { spot: a.spot }); }
    const s = { id: ++this.shotId, by: f, spot: a.aim, w: a.shot, at: this.time + fly, power: this.power(f) * lerp(0.8, 1, this.freshness(f)) }; this.shots.push(s);
    this.say('loose', f, { id: s.id, spot: a.aim, kind: a.shot.kind, big: a.big, cut: a.cut, time: fly });
  }
  arrivals() {
    for (const s of this.shots.filter(q => q.at <= this.time)) {
      this.shots.splice(this.shots.indexOf(s), 1); if (this.over) continue; const f = s.by, d = f.foe, w = s.w; this.arriving = s.id;
      const spot = this.isBehind(f) ? 'back' : s.spot;
      if (this.evades(d, s.spot)) { d.stats.dodged++; const close = d.act.t < 0.17; if (close) d.stamina = Math.min(d.maxStamina, d.stamina + 10); this.say('evade', f, { spot, close }); }
      else if (spot !== 'back' && d.armed && this.guarding(d, spot)) {
        const clean = d.guard.clean && this.time - d.guard.ready <= GUARD.perfect; d.stats[clean ? 'perfect' : 'blocked']++;
        if (clean) d.stamina = Math.min(d.maxStamina, d.stamina + GUARD.perfectGain); else { this.spend(d, w.push * s.power * (d.weapon.soak ?? 1)); if (!d.weapon.soak) d.edge = Math.max(0, d.edge - 3); this.shove(f, d, 0.6 + w.push * 0.06); this.start(d, 'recoil', GUARD.defenderRecoil, { spot }); }
        this.say('block', d, { spot, clean });
      } else { f.stats.landed++; this.wound(f, d, spot, w.cut * s.power, w.bleed, w.hurt, w.armor ?? 1); }
      this.arriving = null;
    }
  }
  // Which kind of cut this is. It only changes how the strike looks, never its timing, reach or damage.
  chooseCut(f, spot, chained) {
    const was = f.act, w = f.weaponId, low = spot === 'lthigh' || spot === 'rthigh';
    if (w === 'bow' || w === 'staff') return 'near';
    if (w === 'knife') return f.running ? 'plunge' : spot === 'back' ? 'back' : spot === 'heart' || was.name === 'dodge' ? 'lunge' : chained >= 3 ? 'cross' : low ? 'low' : chained % 2 ? 'slash2' : 'slash';
    if (w === 'shield') return f.running ? 'bash' : spot === 'heart' ? 'lunge' : low ? 'low' : chained >= 2 ? 'bash' : chained ? 'slash2' : 'slash';
    if (spot === 'heart') return 'thrust';
    if (f.running) return low ? 'sweep' : 'leap';
    if (low) return 'sweep';
    if (spot === 'head') return 'over';
    if (chained >= (f.style === 'anime' ? 3 : 2)) return 'spin';
    if (was.name === 'dodge') return 'rise';
    if (chained) return was.cut === 'rise' ? 'diag' : was.cut === 'flat' ? 'diag' : was.spot === spot ? 'flat' : 'rise';   // a falling cut ends low, so the next one comes up from there
    return f.stats.strikes % 2 ? 'flat' : 'diag';
  }
  punch(f, aim) {
    const sp = this.speed(f), side = f.act.name === 'punch' ? 1 - f.act.side : 0;
    this.spend(f, PUNCH.cost);
    const wind = PUNCH.windup * Math.sqrt(f.tell) / sp;
    this.start(f, 'punch', wind + PUNCH.recover / sp, { wind, spot: aim, side, landed: false });
    this.say('punch', f);
  }
  dodge(f) {
    const i = f.input, moving = i.mx || i.mz;
    let kind = 'back', dx, dz;
    const s = Math.sin(f.yaw), c = Math.cos(f.yaw);
    if (i.sprint && moving) kind = 'roll';
    else if (Math.abs(i.mx) > Math.abs(i.mz) * 0.9 && i.mx) kind = 'side';
    else if (i.mz > 0) kind = 'slide';
    if (kind === 'side') { const k = Math.sign(i.mx); dx = -c * k; dz = s * k; }
    else if (kind === 'back') { dx = -s; dz = -c; }
    else if (kind === 'roll') { const n = Math.hypot(i.mx, i.mz); dx = (s * i.mz - c * i.mx) / n; dz = (c * i.mz + s * i.mx) / n; }
    else {                                                     // slide past the opponent's shoulder
      const d = this.dist(), side = i.mx ? Math.sign(i.mx) : (this.random() < 0.5 ? -1 : 1);
      const off = d < 3.6 ? Math.asin(clamp((f.race.radius + f.foe.race.radius + 0.22) / Math.max(d, 1), 0, 0.8)) : 0;
      const y = this.toFoe(f) - side * off; dx = Math.sin(y); dz = Math.cos(y);
    }
    const D = DODGES[kind];
    this.spend(f, D.cost);
    const [far, long] = f.style === 'anime' ? FLAIR.dodge[kind] : [1, 1];
    this.start(f, 'dodge', D.dur * long / Math.sqrt(this.speed(f)), { kind, dx, dz, side: kind === 'side' ? Math.sign(i.mx) : 0, safe: D.safe, low: D.low, dist: D.dist * far * Math.sqrt(this.walk(f)) });
    f.guard.on = false;
    this.say('dodge', f, { kind });
  }

  advance(f, dt) {
    const a = f.act;
    a.t += dt;
    // stamina
    if (this.time - f.spent > STAMINA.delay && a.name !== 'strike') {
      const ribs = Math.pow(0.85, f.woundsAt('left') + f.woundsAt('right'));
      f.stamina = Math.min(f.maxStamina, f.stamina + (f.guard.on ? STAMINA.regenGuard : STAMINA.regen) * ribs * dt * (f.last.active ? 2 : 1));
    }
    // blood
    if (f.last.active) {
      f.last.left -= dt;
      if (f.last.left <= 0) return this.kill(f, 'laststand');
    } else if (f.wounds.length && !f.dead) {
      f.blood -= f.bleedRate * dt;
      if (f.blood <= 0) this.fall(f, 'bleed');
    }
    if (f.act !== a) return;
    if (a.wind !== undefined && !a.landed && a.t >= a.wind) {
      a.landed = true;
      if (a.name === 'strike') a.far ? this.loose(f) : this.resolveStrike(f);
      else if (a.name === 'kick') this.resolveKick(f);
      else if (a.name === 'punch') this.resolvePunch(f);
      else if (a.name === 'disarm') this.resolveDisarm(f);
    }
    if (f.act !== a) return;
    if (a.name === 'patch' && a.t >= a.dur) {
      f.bandages--; f.wounds = [];
      if (f.last.active) { f.last.active = false; f.blood = LAST_STAND.blood; }
      else f.blood = Math.min(f.maxBlood, f.blood + PATCH.gain);
      this.say('patched', f); this.start(f, 'idle', 0);
    } else if (a.name === 'grab' && a.t >= a.dur) {
      f.armed = true; f.sword = null; this.say('armed', f); this.start(f, 'idle', 0);
    } else if (a.name !== 'idle' && a.name !== 'patch' && a.name !== 'dead' && a.t >= a.dur) this.start(f, 'idle', 0);
  }

  inReach(f, reach, arc) {
    return this.dist() <= this.reach(f, reach) && Math.abs(wrap(this.toFoe(f) - f.yaw)) <= arc;
  }
  evades(d, spot) {
    const a = d.act;
    return a.name === 'dodge' && a.t >= a.safe[0] && a.t <= a.safe[1] && !(a.low && (spot === 'lthigh' || spot === 'rthigh'));
  }

  resolveStrike(f) {
    const a = f.act, d = f.foe, w = f.weapon;
    if (!this.inReach(f, w.reach + 0.1, a.spot === 'heart' ? 0.6 : 0.95)) { a.result = 'whiff'; return this.say('whiff', f, { spot: a.spot }); }
    if (this.evades(d, a.aim)) {
      a.result = 'evade'; d.stats.dodged++; const close = d.act.t < 0.17;
      if (close) d.stamina = Math.min(d.maxStamina, d.stamina + 10);
      return this.say('evade', f, { spot: a.spot, close });
    }
    const da = d.act;
    if (da.name === 'strike' && !da.far && !da.landed && da.wind - da.t < CLASH_WINDOW && this.inReach(d, d.weapon.reach + 0.1, 0.9)) {
      a.result = da.result = 'clash'; da.landed = true;
      this.shove(f, d, 2.2); this.shove(d, f, 2.2);
      this.start(f, 'stagger', 0.42, { why: 'clash' }); this.start(d, 'stagger', 0.42, { why: 'clash' });
      return this.say('clash', f);
    }
    const spot = this.isBehind(f) ? 'back' : a.aim;
    a.spot = spot;
    if (spot !== 'back' && d.armed && this.guarding(d, spot)) return this.block(f, d, spot);
    a.result = 'hit'; f.stats.landed++;
    this.wound(f, d, spot, w.cut * this.power(f) * lerp(0.8, 1, this.freshness(f)), w.bleed, w.hurt, w.armor);
  }

  block(f, d, spot) {
    const a = f.act, w = f.weapon, sp = this.speed(f);
    if (d.guard.clean && this.time - d.guard.ready <= GUARD.perfect) {
      a.result = 'perfect'; d.stats.perfect++;
      d.stamina = Math.min(d.maxStamina, d.stamina + GUARD.perfectGain);
      this.start(f, 'stagger', GUARD.stagger, { why: 'perfect', spot });
      this.shove(d, f, 1.6);
      return this.say('perfect', d, { spot });
    }
    a.result = 'block'; d.stats.blocked++;
    a.dur = a.t + GUARD.attackerRecoil / sp;
    this.spend(d, w.push * this.power(f) * (d.weapon.soak ?? 1)); d.edge = Math.max(0, d.edge - (d.weapon.wide ? w.wear * 0.35 : w.wear));
    this.shove(f, d, 1.0 + w.push * 0.07);
    this.say('block', d, { spot, worn: d.edge <= 0 });
    if (d.edge <= 0) {                                         // a worn-out blade no longer stops everything
      this.wound(f, d, spot === 'heart' ? 'left' : spot, w.cut * this.power(f) * GUARD.wornLeak, w.bleed * 0.5, 0.2, 0);
      return;
    }
    if (this.random() < this.slipChance(d)) return this.loseSword(d, f, 'grip');
    this.start(d, 'recoil', GUARD.defenderRecoil, { spot });
  }

  wound(f, d, spot, cut, bleed, hurt, armorHit, fist) {
    const plate = d.armor[spot] || 0;
    d.stats.taken++;
    if (plate > 0 && !fist) {
      d.armor[spot] = Math.max(0, plate - armorHit);
      this.say('plate', f, { spot, broken: d.armor[spot] <= 0 });
      this.shove(f, d, 1.8);
      if (armorHit <= plate) { d.guard.on = false; this.start(d, 'hurt', hurt * 0.8, { spot }); return; }
      cut *= 0.6; if (spot === 'heart') spot = 'left';         // the plate takes the killing force, the blade still cuts
    }
    if (spot === 'heart' && !fist) { this.say('hit', f, { spot, deep: true }); return this.kill(d, 'heart'); }
    if (d.last.active) d.last.left -= fist ? 0.6 : LAST_STAND.hitCost;
    else d.blood -= cut * (fist && spot === 'heart' ? 1.2 : SPOT_RULES[spot].blood);
    if (!fist) d.wounds.push({ spot, bleed, t: this.time });
    d.guard.on = false;
    this.shove(f, d, fist ? 1.4 : 1.5 + hurt * 2);
    this.say(fist ? 'punched' : 'hit', f, { spot });
    this.start(d, 'hurt', hurt, { spot });
    if (d.last.active) { if (d.last.left <= 0) this.kill(d, 'laststand'); }
    else if (d.blood <= 0) this.fall(d, 'wounds');
  }

  resolveKick(f) {
    const a = f.act, d = f.foe;
    if (!this.inReach(f, KICK.reach, 0.8)) { a.result = 'whiff'; return this.say('kickMiss', f); }
    if (this.evades(d, 'heart')) { a.result = 'evade'; d.stats.dodged++; return this.say('evade', f, { spot: 'heart' }); }
    a.result = 'hit'; d.guard.on = false;
    this.spend(d, KICK.tire * this.power(f));
    if (!d.last.active) d.blood = Math.max(1, d.blood - KICK.blood * this.power(f));
    this.shove(f, d, KICK.push * Math.sqrt(this.power(f)));
    this.start(d, 'stagger', KICK.stagger, { why: 'kick' });
    this.say('kicked', f);
  }
  resolvePunch(f) {
    const a = f.act, d = f.foe;
    if (!this.inReach(f, PUNCH.reach, 0.8) || this.evades(d, a.spot)) { a.result = 'whiff'; return this.say('kickMiss', f); }
    if (d.armed && this.guarding(d, a.spot)) {
      a.result = 'block'; a.dur = a.t + GUARD.attackerRecoil; d.stats.blocked++;
      return this.say('block', d, { spot: a.spot, soft: true });
    }
    a.result = 'hit';
    this.wound(f, d, a.spot, PUNCH.blood * this.power(f), 0, PUNCH.hurt, 0, true);
  }
  resolveDisarm(f) {
    const a = f.act, d = f.foe;
    if (!d.armed || !this.inReach(f, f.weapon.reach + DISARM.reachBonus, 0.8)) { a.result = 'whiff'; return this.say('whiff', f, { spot: 'heart' }); }
    if (this.evades(d, 'heart')) { a.result = 'evade'; d.stats.dodged++; return this.say('evade', f, { spot: 'heart' }); }
    const p = this.disarmChance(d) + (d.act.name === 'strike' && !d.act.landed ? 0.15 : 0);
    if (this.random() < p) { a.result = 'hit'; f.stats.disarms++; return this.loseSword(d, f, 'disarm'); }
    a.result = 'block'; this.shove(f, d, 1.4); this.spend(d, 6);
    if (d.act.name === 'strike' && !d.act.landed) this.start(d, 'stagger', 0.3, { why: 'clash' });
    this.say('beat', f);
  }

  loseSword(d, f, why) {
    d.armed = false; d.guard.on = false;
    const y = Math.atan2(d.x - f.x, d.z - f.z) + (this.random() - 0.5) * 2.6;
    let x = d.x + Math.sin(y) * DISARM.fly, z = d.z + Math.cos(y) * DISARM.fly;
    const r = Math.hypot(x, z), m = RING - 0.8; if (r > m) { x *= m / r; z *= m / r; }
    d.sword = { x, z, fromX: d.x, fromZ: d.z, at: this.time, landAt: this.time + 0.85 };
    this.start(d, 'stagger', 0.5, { why: 'disarm' });
    this.say('disarmed', d, { why });
  }

  // blood ran out: last stand once, otherwise death. Returns true when the fighter died.
  fall(f, cause) {
    if (this.immortal === f.id || this.immortal === 'both') { f.blood = Math.max(f.blood, 12); f.wounds = []; return false; }
    if (!f.last.used) {
      f.last = { active: true, used: true, left: LAST_STAND.time }; f.blood = 0; f.stamina = f.maxStamina;
      f.guard.on = false;
      this.shove(f, f.foe, 4.2);
      if (f.foe.act.name !== 'patch') this.start(f.foe, 'stagger', 0.35, { why: 'aura' });
      this.start(f, 'rise', 0.55);
      this.say('laststand', f); return false;
    }
    this.kill(f, cause); return true;
  }
  kill(f, cause) {
    if (this.over) return;
    if (this.immortal === f.id || this.immortal === 'both') { f.wounds = []; f.blood = Math.max(f.blood, 30); this.start(f, 'hurt', 0.6, { spot: 'heart' }); this.say('wouldDie', f, { cause }); return; }
    this.start(f, 'dead', 1e9, { cause }); f.guard.on = false;
    this.over = true; this.winner = f.foe.id; this.cause = cause;
    if (f.foe.busy && f.foe.act.name !== 'strike') this.start(f.foe, 'idle', 0);
    f.foe.guard.on = false;
    this.say('kill', f.foe, { cause });
  }

  // ---- movement
  shove(from, to, v) {
    const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz) || 1;
    to.px += dx / d * v; to.pz += dz / d * v;
  }
  body(f, dt) {
    const i = f.input, a = f.act, s = Math.sin(f.yaw), c = Math.cos(f.yaw);
    let wx = 0, wz = 0, turn = MOVE.turn, face = this.toFoe(f);
    const aiming = a.name === 'strike' && a.far, moving = (i.mx || i.mz) && (a.name === 'idle' || a.name === 'feint' || a.name === 'recoil' || aiming && a.shot.move);
    f.running = false;
    if (moving) {
      const n = Math.max(1, Math.hypot(i.mx, i.mz)), mx = i.mx / n, mz = i.mz / n;
      const fy = this.toFoe(f), fs = Math.sin(fy), fc = Math.cos(fy);
      if (i.sprint && !i.guard && !aiming) {
        const v = MOVE.sprint * (f.style === 'anime' ? FLAIR.sprint : 1) * this.walk(f) * lerp(0.7, 1, clamp(f.tired * 3, 0, 1));
        wx = (fs * mz - fc * mx) * v; wz = (fc * mz + fs * mx) * v;
        face = Math.atan2(wx, wz); f.running = true; this.spend(f, STAMINA.sprint * dt);
      } else {
        const k = this.walk(f) * (f.guard.on ? MOVE.guard : aiming ? a.big ? 0.22 : 0.5 : 1);
        const along = mz * (mz > 0 ? MOVE.forward : MOVE.back) * k, across = mx * MOVE.side * k;
        wx = fs * along - fc * across; wz = fc * along + fs * across;
      }
    }
    if (aiming) turn = a.landed ? MOVE.turnWindup : MOVE.turn;
    else if (a.name === 'strike' || a.name === 'kick' || a.name === 'punch' || a.name === 'disarm') {
      turn = a.landed || a.wind - a.t < 0.1 ? MOVE.turnCommitted : MOVE.turnWindup;
      // step into the strike: close the last bit of distance as the blade comes round
      if (!a.landed && a.t > a.wind * 0.35) {
        const own = a.name === 'kick' ? KICK.reach : a.name === 'punch' ? PUNCH.reach : f.weapon.reach;
        const want = this.reach(f, own) - 0.42, gap = this.dist() - want;
        if (gap > 0) { const v = Math.min(gap / Math.max(0.05, a.wind - a.t), 3.4 * this.walk(f)); wx = s * v; wz = c * v; }
      }
    } else if (a.name === 'stagger' || a.name === 'hurt') turn = MOVE.turnHurt;
    else if (a.name === 'dead') turn = 0;
    if (a.name === 'strike' && !aiming && f.style === 'anime') return this.dash(f, a, dt);
    if (a.name === 'dodge') {
      const e = t => 1 - Math.pow(1 - clamp(t / a.dur, 0, 1), a.kind === 'side' || a.kind === 'back' ? 2.4 : 1.7);
      const step = a.dist * (e(a.t) - e(a.t - dt));
      f.x += a.dx * step; f.z += a.dz * step; f.vx = a.dx * step / dt * 0.4; f.vz = a.dz * step / dt * 0.4;
      if (a.kind === 'slide' || a.kind === 'roll') { face = Math.atan2(a.dx, a.dz); turn = 22; if (a.t > a.dur * 0.72) { face = this.toFoe(f); turn = 16; } }
    } else {
      const k = 1 - Math.exp(-MOVE.accel * dt);
      f.vx += (wx - f.vx) * k; f.vz += (wz - f.vz) * k;
      f.x += f.vx * dt; f.z += f.vz * dt;
    }
    this.drift(f, dt);
    const dy = wrap(face - f.yaw), m = turn * dt;
    f.yaw = wrap(f.yaw + clamp(dy, -m, m));
  }
  // anime style: sink back a little, be gone, be there. A flat cut goes right past the opponent and stops with its back to them
  dash(f, a, dt) {
    const s = Math.sin(f.yaw), c = Math.cos(f.yaw), left = a.wind - a.t, leap = a.cut === 'leap' || a.cut === 'plunge', burst = leap ? a.wind * 0.88 : FLAIR.burst; let v = 0, turn = a.landed ? 0 : left < burst ? 3 : MOVE.turn;
    if (!a.landed) { if (left < burst) { const gap = this.dist() - (this.reach(f, f.weapon.reach) - 0.42); v = gap > 0 ? Math.min(gap / Math.max(dt, left), (FLAIR.dash[a.cut] ?? 2) / burst) : 0; } else if (!f.chain) v = -0.45; }
    else if (a.cut === 'flat' && !f.chain && a.result !== 'block' && a.result !== 'perfect') { a.past ??= this.dist() + FLAIR.past; const go = a.past * Math.min(1, dt / 0.10); a.gone = (a.gone || 0) + go; if (a.gone <= a.past + 0.01) { v = go / dt; a.through = true; } else a.through = false; }
    if (a.landed && a.t > a.wind + (a.dur - a.wind) * 0.70) turn = 13;
    f.vx = s * v; f.vz = c * v; f.x += f.vx * dt; f.z += f.vz * dt; if (a.landed) f.vx = f.vz = 0; this.drift(f, dt);
    const m = turn * dt; f.yaw = wrap(f.yaw + clamp(wrap(this.toFoe(f) - f.yaw), -m, m));
  }
  drift(f, dt) {                                               // shoves fade out
    f.x += f.px * dt; f.z += f.pz * dt;
    const k = Math.exp(-6.5 * dt); f.px *= k; f.pz *= k;
    if (this.over) { f.vx *= k; f.vz *= k; }
    const r = Math.hypot(f.x, f.z); if (r > RING) { f.x *= RING / r; f.z *= RING / r; }
  }
  separate() {
    const [a, b] = this.f; if (a.act.through || b.act.through) return; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.001;
    const slide = a.act.kind === 'slide' || b.act.kind === 'slide';
    const min = a.race.radius + b.race.radius + (slide ? 0.05 : 0.3);
    if (d >= min) return;
    const p = (min - d) / d / 2;
    a.x -= dx * p; a.z -= dz * p; b.x += dx * p; b.z += dz * p;
    for (const f of this.f) { const r = Math.hypot(f.x, f.z); if (r > RING) { f.x *= RING / r; f.z *= RING / r; } }
  }
}

// Turns a mouse/stick position on the aim star into a spot. sx: screen right is +1, sy: up is +1.
// "own" = choosing which of your own spots to guard, otherwise a spot on a foe who faces you (mirrored).
export function spotFromStar(sx, sy, own, current, stick = 0.12) {
  let best = 'heart', bd = 1e9;
  for (const [spot, [x, y]] of Object.entries(STAR)) {
    const px = own ? -x : x;                                   // a foe's left is on your right
    const d = Math.hypot(sx - px, sy - y) - (spot === current ? stick : 0) - (spot === 'heart' ? 0.05 : 0);
    if (d < bd) { bd = d; best = spot; }
  }
  return best;
}
