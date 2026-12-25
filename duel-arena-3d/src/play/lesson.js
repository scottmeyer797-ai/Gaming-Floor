// The lesson: old Alden teaches every move, one at a time. Nobody can die here.
import { GUARD } from '../game/rules.js';
const pickFrom = (l, not) => { const o = l.filter(x => x !== not); return o[Math.random() * o.length | 0]; };
export class Lesson {
  constructor(match, onStep, onEnd) {
    this.m = match; this.me = match.f[0]; this.al = match.f[1]; this.onStep = onStep; this.onEnd = onEnd; this.i = -1; this.wait = 0; this.t = 0; this.al.tell = 2.7; const me = this.me, al = this.al, L = this;
    this.steps = [
      { say: 'You hold a sword like a broom. Never mind. Walk to me.', do: '[W] [A] [S] [D] walk. Come within reach of my sword.', start: () => { this.walked = 0; }, tick: dt => { this.walked += Math.hypot(me.vx, me.vz) * dt; return this.walked > 1.2 && match.duel.dist() < 2.5; } },
      { say: 'Six weak spots in front, one on the back. A cut only counts if it lands on one.', do: 'Move the mouse to choose a spot, [LEFT CLICK] to strike. Hit three different spots.', start: () => { this.hits = new Set(); this.gap = [1.7, 2.1]; }, on: e => { if ((e.type === 'hit' || e.type === 'plate') && e.by === 0) this.hits.add(e.spot); return this.hits.size >= 3; }, count: () => `${this.hits.size} / 3` },
      { say: 'My turn. Watch the ring, not the blade. It shows where I will land.', do: 'Hold [RIGHT CLICK] and push the mouse toward the ring before it closes. Block three.', start: () => { this.n = 0; this.attack = ['left', 'right', 'head', 'lthigh', 'rthigh']; this.every = 1.3; }, on: e => { if ((e.type === 'block' || e.type === 'perfect') && e.by === 0) this.n++; return this.n >= 3; }, count: () => `${this.n} / 3` },
      { say: 'Holding a guard wears your sword and your arms. Better to meet the blade late.', do: 'Raise the guard at the moment the ring turns white. That is a perfect block.', start: () => { this.attack = ['left', 'right', 'head']; this.every = 1.6; this.tries = 0; }, on: e => { if (e.type === 'windup' && e.by === 1) this.tries++; return e.type === 'perfect' && e.by === 0; }, late: () => this.tries > 14 },
      { say: 'Not every strike has to be met. Let one pass you by.', do: '[A] or [D] with [SPACE] as the blade lands sidesteps it. [W] with [SPACE] slides past, [S] or nothing steps back, [SHIFT] makes it a roll.', start: () => { this.attack = ['left', 'right', 'head', 'heart']; this.every = 1.6; this.tries = 0; }, on: e => { if (e.type === 'windup' && e.by === 1) this.tries++; return e.type === 'evade' && e.by === 1; }, late: () => this.tries > 16 },
      { say: 'Now I guard wherever you look. So lie to me.', do: 'Start a strike, tap [RIGHT CLICK] before it lands to pull it back, then strike a different spot.', start: () => { this.watch = true; this.fooled = -9; this.gap = [1.7, 2.1]; }, on: e => { if (e.type === 'feint' && e.by === 0) { this.fooled = this.t; this.lie = e.spot; } return (e.type === 'hit' || e.type === 'plate') && e.by === 0 && this.t - this.fooled < 2.4; } },
      { say: 'A man behind a wall. What do you do with a wall?', do: '[F] kicks. It breaks a guard and leaves them off balance.', start: () => { this.hide = 'heart'; this.gap = [1.4, 1.7]; }, on: e => e.type === 'kicked' && e.by === 0 },
      { say: 'My arms are heavy. A tired hand opens.', do: '[E] beats at their sword. The more tired they are, the more likely it flies.', start: () => { this.weak = true; this.tries = 0; this.gap = [1.7, 2.1]; }, on: e => { if (e.type === 'beat' && ++this.tries >= 2) this.m.duel.random = () => 0; if (e.type === 'disarmed' && e.by === 1) { this.m.duel.random = Math.random; return true; } } },
      { say: 'You are bleeding. Every open wound makes it run faster, and it will not stop on its own.', do: 'Step away and hold [R] until the wound is bound. You carry two bandages.', start: () => { me.wounds = [{ spot: 'left', bleed: 1.0, t: 0 }, { spot: 'rthigh', bleed: 0.8, t: 0 }]; me.blood = 62; me.bandages = 2; this.gap = [4.2, 5]; }, on: e => e.type === 'patched' && e.by === 0 },
      { say: 'Last. The heart ends a duel in one cut. It is the slowest strike there is, and most fighters wear a plate over it.', do: 'Aim at the heart. The first strike breaks the plate, the second one kills.', start: () => { al.armor.heart = 1; this.gap = [1.7, 2.1]; }, on: e => e.type === 'wouldDie' },
    ];
    match.on(e => { if (this.i < 0 || this.i >= this.steps.length || this.done) return; if (this.steps[this.i].on?.(e)) this.pass(); else this.onStep(this, false); });
    this.next();
  }
  get step() { return this.steps[this.i]; }
  reset() { for (const f of [this.me, this.al]) { f.blood = f.maxBlood; f.wounds = []; f.stamina = f.maxStamina; f.edge = 100; if (!f.armed) { f.armed = true; f.sword = null; } f.last = { active: false, used: false, left: 0 }; f.bandages = 2; f.armor = { ...f.maxArmor }; } this.m.duel.random = Math.random; this.attack = null; this.watch = this.weak = false; this.hide = null; this.gap = [1.9, 2.4]; this.at = this.t + 1.4; }
  next() { this.i++; this.done = false; if (this.i >= this.steps.length) { this.onEnd(); return; } this.reset(); this.step.start?.(); this.onStep(this, true); }
  pass() { if (this.done) return; this.done = true; this.wait = 1.1; this.onStep(this, false); this.m.g.sound.play('perfect', { v: 0.22, rate: 1.5 }); }
  skip() { if (this.i < this.steps.length) { this.done = true; this.wait = 0.01; } }
  update(dt) {
    if (this.i >= this.steps.length) return; this.t += dt; const { m, me, al } = this, d = m.duel.dist(), i = al.input; if (this.done) { if ((this.wait -= dt) <= 0) this.next(); return; }
    if (this.step.tick?.(dt) || this.step.late?.()) this.pass();
    i.mz = d > this.gap[1] ? 0.8 : d < this.gap[0] ? -0.7 : 0; i.mx = 0; i.guard = false; i.sprint = false; if (this.weak) al.stamina = Math.min(al.stamina, 14); if (!this.weak) al.stamina = Math.max(al.stamina, 60); al.blood = Math.max(al.blood, 40); if (this.i !== 8) me.blood = Math.max(me.blood, 45); if (me.wounds.length > 3 && this.i !== 8) me.wounds.length = 3;
    if (this.attack) { if (al.act.name !== 'idle') this.at = Math.max(this.at, this.t + this.every * 0.6); else if (this.t > this.at && d < 2.7) { this.last = i.aim = pickFrom(this.attack, this.last); al.press('strike'); this.at = this.t + this.every; } }
    if (this.watch && al.act.name === 'idle') { const a = me.act; i.guard = true; if (this.t - this.fooled < 1.0) i.aim = this.lie; else if (a.name === 'strike' && !a.landed && a.t > 0.10) i.aim = a.aim; else i.aim = me.input.aim; }
    if (this.hide) { i.guard = true; i.aim = me.act.name === 'strike' ? me.act.aim : me.input.aim; }
  }
}
