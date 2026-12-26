// Puts one duel on screen: runs the rules, moves the fighters, and turns everything that happens into sparks, sound, words and camera moves.
import * as THREE from 'three';
import { Duel, clamp, lerp } from '../game/duel.js'; import { Brain, TEMPERS } from '../game/brain.js'; import { Actor } from '../char/actor.js'; import { ASSETS } from '../assets/index.js'; import { ROSTER } from './roster.js'; import { ARMED, Armed } from '../char/armed.js'; import { Shots, magicOf } from './shots.js';
const V = () => new THREE.Vector3(), p0 = V(), p1 = V(), p2 = V(), p3 = V(), dir = V(), tmp = V();
export function otherColours(pal) {                          // a second outfit for mirror matches
  const c = new THREE.Color(), h = {}; const turn = (s, d) => { c.set(s).getHSL(h); c.setHSL((h.h + 0.45) % 1, h.s * 0.85, clamp(h.l * d, 0, 1)); return '#' + c.getHexString(); };
  return pal.map(p => p.kind === 'skin' || p.kind === 'metal' ? p : { ...p, c: turn(p.c, p.kind === 'hair' ? 0.8 : 0.85), s: turn(p.s, 0.85) });
}
export class Match {
  // a, b: { who, weapon, level, tell, temper (none = a person plays) }
  constructor(g, a, b, o = {}) {
    this.g = g; this.o = o; const scene = g.stage.scene, F = c => { const r = ROSTER[c.who]; return { name: r.name, race: c.race || r.race, weapon: c.weapon || r.weapon, level: c.level, style: c.style ?? 'anime', tell: c.tell, noLastStand: c.noLastStand, bandages: c.bandages }; };
    this.cfg = [a, b]; this.duel = new Duel(F(a), F(b), { seed: (Math.random() * 1e9) | 0, random: Math.random, immortal: o.immortal ?? null, gap: o.gap ?? 2.7 }); this.f = this.duel.f;
    if (o.axis !== undefined) { const s = Math.sin(o.axis), c = Math.cos(o.axis), g0 = o.gap ?? 2.7; this.f.forEach((q, i) => { q.x = s * (i ? g0 : -g0); q.z = c * (i ? g0 : -g0); q.yaw = o.axis + (i ? Math.PI : 0); }); }
    this.actors = [a, b].map((c, i) => new (ARMED.includes(this.f[i].weaponId) ? Armed : Actor)(ASSETS[c.who], this.f[i], scene, { live: c.style === undefined, fx: g.fx, element: c.element ?? magicOf(c.who), ...(i && a.who === b.who ? { pal: otherColours(ASSETS[c.who].meta.pal) } : {}) }));
    this.brains = [a, b].map((c, i) => c.temper ? new Brain(this.duel, this.f[i], o.react && o.react !== 1 ? { ...TEMPERS[c.temper], react: TEMPERS[c.temper].react * o.react } : TEMPERS[c.temper], Math.random) : null);
    this.shots = new Shots(this); this.lost = [0, 0]; this.had = this.f.map(f => f.blood); this.hold = 0; this.slow = 1; this.slowLeft = 0; this.t = 0; this.log = []; this.quiet = o.quiet; this.active = o.active ?? true; this.stepAt = [0, 0]; this.beatAt = 0; this.dripAt = [0, 0]; this.auraAt = 0; this.endAt = null; this.listeners = []; this.view = o.view ?? 0; this.speedK = 0; this.focus = [0.5, 0.5];
    [a, b].forEach((c, i) => { const r = ROSTER[c.who], t = g.fx.trails[i]; for (const q of [t, g.fx.trails[2 + i]]) { q.dress(c.element ?? r.element, r.trail); if (this.f[i].style === 'anime') q.life *= 1.6; q.pts = []; } });
    for (let k = 0; k < 2; k++) this.actors.forEach((x, i) => x.update(0, this.actors[1 - i]));
  }
  dispose() { this.shots.dispose(); this.actors.forEach(a => a.dispose()); this.g.fx.trails.forEach(t => { t.pts = []; t.mesh.visible = false; }); }
  on(fn) { this.listeners.push(fn); }
  freeze(s) { this.hold = Math.max(this.hold, s); }
  slowmo(k, s) { this.slow = k; this.slowLeft = s; }
  me() { return this.actors[this.view]; }
  foe() { return this.actors[1 - this.view]; }

  update(real) {
    let dt = Math.min(real, 0.05); if (this.hold > 0) { this.hold -= real; dt = 0; } else if (this.slowLeft > 0) { this.slowLeft -= real; dt *= this.slow; } this.dt = dt; this.t += dt;
    if (dt > 0) {
      const n = Math.max(1, Math.ceil(dt / 0.0168));
      for (let i = 0; i < n; i++) { if (this.active) for (const b of this.brains) b?.update(); if (this.active || this.duel.over) this.duel.step(dt / n); }
      if (this.had) this.f.forEach((f, i) => { this.lost[i] = this.had[i] - f.blood; });
      for (const e of this.duel.takeEvents()) { this.log.push(e); this.show(e); for (const l of this.listeners) l(e, this); }
      this.had = this.f.map(f => f.blood);
      if (this.duel.over && this.winner === undefined) { this.winner = this.duel.winner; this.endAt = this.t; }
      if (this.winner !== undefined && this.duel.cause) { const w = this.f[this.winner]; if (this.t - this.endAt > (this.duel.cause === 'heart' ? 1.0 : 0.8)) { if (w.act.name !== 'idle') { w.act = { name: 'idle', t: 0, dur: 0 }; } w.winT = (w.winT ?? 0) + dt; } }
    }
    this.actors.forEach((a, i) => a.update(dt, this.actors[1 - i])); this.shots.update(dt); this.after(dt, real);
  }
  // small continuous things: trails, footsteps, dripping blood, glow of the last stand
  after(dt, real) {
    const { fx, sound, stage } = this.g;
    this.actors.forEach((x, i) => {
      const f = x.f, a = f.act, T = fx.trails[i];
      if (dt > 0) {
        x.bladeEnds(p0, p1); const tip = x.lastTip ||= p1.clone(), v = tip.distanceTo(p1) / dt; tip.copy(p1);
        const hot = !a.far && (a.name === 'strike' || a.name === 'disarm') && f.armed && a.t > a.wind * 0.5 && a.t < a.wind + 0.20; const el = this.cfg[i].element ?? ROSTER[this.cfg[i].who].element; if (el && f.armed) { if (hot && v > 5) fx.shed(el, p0, p1, tmp.subVectors(p1, x.wasTip || p1).divideScalar(dt)); else fx.smoulder(el, p0, p1, dt); } (x.wasTip ||= p1.clone()).copy(p1); if (hot && v > 3.2) T.push(p0, p1); x.tipSpeed = v; if (x.offEnds?.(p2, p3)) { const w = x.offTip ||= p3.clone(); if (hot && w.distanceTo(p3) / dt > 3.2) fx.trails[2 + i].push(p2, p3); w.copy(p3); }
        if (hot && !a.sung && a.wind - a.t < 0.13) { a.sung = true; sound.play({ thin: 'whoosh0', long: 'whoosh1', great: 'whoosh2', knife: 'knife' + f.chain % 2, shield: a.cut === 'bash' ? 'whoosh2' : 'whoosh0' }[f.weaponId] || 'whoosh1', { v: 0.55, rate: f.last.active ? 1.15 : 1 }); }
        if (a.name === 'strike' && !a.far && a.spot === 'heart' && !a.glint && a.t > a.wind * 0.30) { a.glint = true; fx.flare(p1, 0.9, ROSTER[this.cfg[i].who].trail[0], 0.34); if (i !== this.view) sound.play('tick', { v: 0.8, rate: 1.9, wet: 0.6 }); }
        const L = x.rig.landed; if (L && x.ready >= 1) { const pos = L.pos || L.now || L; if (this.t - this.stepAt[i] > 0.09) { this.stepAt[i] = this.t; sound.play('step', { v: f.running ? 0.34 : 0.16, rate: f.raceId === 'orc' ? 0.78 : f.raceId === 'elf' ? 1.2 : 1, pan: this.pan(f) }); if (f.running) fx.dust(f.x, f.z, 2, { size: 0.7, speed: 0.5 }); } }
        if (a.name === 'dodge' && a.kind === 'slide' && a.t < a.dur * 0.7) fx.dust(f.x, f.z, 1, { size: 0.9, dx: -a.dx * 1.2, dz: -a.dz * 1.2 });
        if (f.wounds.length && !f.dead && this.t > this.dripAt[i]) { this.dripAt[i] = this.t + clamp(0.5 / f.wounds.length, 0.08, 0.5) * (0.6 + Math.random() * 0.8); const w = f.wounds[Math.random() * f.wounds.length | 0]; fx.drip(x.rig.spot(w.spot, tmp)); }
        if (x.dropped) { x.dropped = false; if (f.act.name !== 'dead') { sound.play('drop', { v: 0.5 }); fx.dust(x.sword.group.position.x, x.sword.group.position.z, 4); fx.sparks(x.sword.group.position, tmp.set(0, 1, 0), 6, { push: 0.4 }); } }
      }
      if (x.style === 'anime') {
        x.trailBehind(dt, ROSTER[this.cfg[i].who].trail[1]); const slam = a.cut === 'over' || a.cut === 'leap' || a.cut === 'plunge' || a.cut === 'bash';
        if (a.name === 'strike' && !a.far && !a.gust && a.wind - a.t < 0.10) { a.gust = true; fx.dust(f.x, f.z, 9, { size: 1.1, speed: 1.5 }); }
        if (a.name === 'strike' && a.landed && !a.boom) { a.boom = true; if (slam) { const s = Math.sin(f.yaw), c = Math.cos(f.yaw); fx.ring(f.x + s * 0.9, f.z + c * 0.9, a.cut === 'leap' ? 4.2 : 3); fx.dust(f.x + s * 0.9, f.z + c * 0.9, 12, { size: 1.2, speed: 2.2 }); } }
        if (a.name === 'strike' && a.through && dt > 0) fx.dust(f.x, f.z, 1, { size: 0.9 });
      }
      const u = x.model.u.uAura.value, s = x.sword.u.uAura.value, on = f.last.active && !this.duel.over ? 0.85 + 0.15 * Math.sin(this.t * 14) : 0; u.x = 1; u.y = 0.22; u.z = 0.12; u.w += (on - u.w) * Math.min(1, real * 7); s.copy(u); x.model.u.uGlow.value = x.sword.u.uGlow.value = 1 + u.w * 1.2;
      if (f.last.active && !this.duel.over && this.t > this.auraAt) { this.auraAt = this.t + 0.035; tmp.set(f.x, 0.9, f.z); fx.motes(tmp, 2, Math.random() < 0.5 ? '#ff5a30' : '#ffb060', 1.6); }
      const fl = x.model.u.uFlash.value, want = x.flash > 0 ? 1 : 0; x.flash = Math.max(0, (x.flash || 0) - real); fl.setRGB(want, want, want); if (want && x.flashC) fl.set(x.flashC);
    });
    // danger: heartbeat and a red edge when the watched fighter is close to bleeding out
    const m = this.f[this.view]; if (!this.quiet && m && !this.duel.over) { const out = m.last.active ? 3 : Math.min(m.bleedOut, m.blood / m.maxBlood * 40); if (out < 14 && this.t > this.beatAt) { this.beatAt = this.t + clamp(out / 14, 0.42, 1); sound.play('heart', { v: 0.85, vary: 0, wet: 0 }); this.beat = 1; } } this.beat = Math.max(0, (this.beat || 0) - real * 2.4);
    this.speedK = Math.max(0, this.speedK - real * 3.2);
  }
  pan(f) { const e = this.g.eye; tmp.set(f.x, 1, f.z); const q = e.project(tmp); return q.behind ? 0 : clamp((q.x - 0.5) * 1.4, -0.7, 0.7); }
  crossing(att, def, out) {                                  // where two blades meet: closest points between them
    att.bladeEnds(p0, p1); def.bladeEnds(p2, p3); const d1 = p1.clone().sub(p0), d2 = p3.clone().sub(p2), r = p0.clone().sub(p2), a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r), c = d1.dot(r), b = d1.dot(d2), den = a * e - b * b; const s = clamp(den > 1e-6 ? (b * f - c * e) / den : 0.7, 0.2, 1), t = clamp((b * s + f) / e, 0, 1); return out.copy(p0).addScaledVector(d1, s).lerp(tmp.copy(p2).addScaledVector(d2, t), 0.55);
  }
  show(e) {
    const { fx, sound, eye, stage, arena, hud } = this.g, by = this.actors[e.by], other = this.actors[1 - e.by], f = by.f, d = other.f, mine = e.by === this.view, word = (...a) => this.quiet || hud?.word(...a), hot = this.quiet ? 0.3 : 1; dir.set(d.x - f.x, 0, d.z - f.z).normalize();
    const at = V(), heavy = f.weaponId === 'great' ? 1.35 : f.weaponId === 'thin' || f.weaponId === 'knife' ? 0.75 : 1; if (this.shots.event(e, by, other, at)) return;
    switch (e.type) {
      case 'guard': if (!e.moved) sound.play('tick', { v: 0.12, rate: 0.6 }); break;
      case 'feint': sound.play('dodge', { v: 0.25, rate: 1.5 }); break;
      case 'dodge': sound.play(e.kind === 'slide' ? 'slide' : 'dodge', { v: e.kind === 'slide' ? 0.55 : 0.45, pan: this.pan(f) }); fx.dust(f.x, f.z, 5, { size: 0.9 }); if (e.kind === 'roll') sound.play('step', { v: 0.4, wait: 0.2, rate: 0.7 }); break;
      case 'kick': sound.play('dodge', { v: 0.35, rate: 1.2 }); break;
      case 'evade': if (e.close) { word('ヒュッ', 'CLOSE DODGE', this.chest(other, at), '#bfe8ff', 0.7); this.slowmo(0.35, 0.28 * hot); eye.kick = -3; } break;
      case 'block': {                                        // by = the one who blocked, so the strike came from the other
        this.crossing(other, by, at); dir.negate(); if (f.weaponId === 'shield' && !e.soft) sound.play('shieldblock', { v: 0.8, pan: this.pan(f) }); const k = e.soft ? 0.4 : d.weaponId === 'great' ? 1.4 : d.weaponId === 'thin' ? 0.8 : 1; by.hitBlade(k); if (!e.soft) { fx.star(at, 0.75 * k, '#ffd257'); fx.sparks(at, tmp.copy(dir).multiplyScalar(-0.4).setY(0.5), 16 * k | 0); if (f.weaponId !== 'shield') sound.play(d.weaponId === 'great' ? 'heavy' : 'clang', { v: 0.62, pan: this.pan(f) }); } else sound.play('punch', { v: 0.4 });
        this.freeze(0.035 * k); eye.shake(0.26 * k * hot); fx.dust(f.x, f.z, 3, { size: 0.6 }); if (e.worn) { word('ギギッ', 'BLADE WORN OUT', at, '#ff9a5a', 0.7); } else if (k > 1) word('ガァン', '', at, '#ffe08a', 0.75); break;
      }
      case 'perfect': {
        this.crossing(other, by, at); by.hitBlade(0.4); fx.flare(at, 2.3, '#bfe8ff', 0.34); fx.star(at, 1.5, '#8fd0ff', 0.2); fx.ring(f.x, f.z, 3.2, '#7fc4ff'); fx.sparks(at, tmp.copy(dir), 30, { c: '#dff2ff', spread: 5 }); sound.play('perfect', { v: 0.7, vary: 0.02, wet: 0.5 }); sound.play('clang', { v: 0.5 });
        this.freeze(0.09); this.slowmo(0.28, 0.42 * hot); eye.shake(0.4 * hot); eye.kick = -5 * hot; this.flash('#dff0ff', 0.30 * hot, 0.10); this.speedK = 0.9 * hot; this.aimLines(at); word('見切り', mine ? 'PERFECT BLOCK' : 'PERFECT BLOCK', at, mine ? '#9fdcff' : '#ff9a8a', 1.15); arena.roar(0.75); sound.play('cheer', { v: 0.28, wait: 0.12 }); break;
      }
      case 'clash': this.crossing(by, other, at); fx.star(at, 2.0, '#ffe08a', 0.24); fx.flare(at, 1.9, '#fff0c0', 0.26); fx.sparks(at, tmp.set(0, 1, 0), 40, { spread: 6 }); fx.ring((f.x + d.x) / 2, (f.z + d.z) / 2, 4.2); sound.play('clash', { v: 0.85, wet: 0.4 }); this.freeze(0.11); eye.shake(0.7 * hot); this.flash('#fff4d8', 0.4 * hot, 0.08); this.speedK = 0.8 * hot; this.aimLines(at); word('ガキィン', 'CLASH', at, '#ffe08a', 1.2); arena.roar(0.6); break;
      case 'plate': other.rig.spot('heart', at); fx.star(at, 1.2 * heavy, '#ffd9a0', 0.2); fx.sparks(at, dir, 22); if (e.broken) { fx.shards(at, dir, 16, '#c9d2e4'); fx.motes(at, 6, '#ffe9a0'); } sound.play('plate', { v: 0.8 }); this.freeze(0.08); eye.shake(0.5 * hot); word('バキィン', e.broken ? 'HEART PLATE BROKEN' : 'HEART PLATE CRACKED', at, '#ffd9a0', 1.0); other.flash = 0.05; other.flashC = '#ffffff'; arena.roar(0.5); break;
      case 'hit': {
        other.rig.spot(e.spot, at); { const by = this.cfg[e.by], el = by.element ?? ROSTER[by.who].element; if (el) fx.burst(el, at, dir); } const last = d.act.name === 'dead' || e.deep; fx.wound(at, tmp.copy(dir).setY(0.25), heavy * (e.spot === 'back' || e.spot === 'head' ? 1.2 : 1)); if (!e.shot) fx.slash(at, 1.9 * heavy, Math.random() * 0.9 - 0.45 + (e.spot === 'head' ? 1.3 : 0.4), '#ff5a5a'); fx.star(at, 0.7 * heavy, '#ff6a5a', 0.14); sound.play(e.shot ? f.weaponId === 'staff' ? 'thud' : 'arrowhit' : 'slash', { v: 0.75, pan: this.pan(d) }); if (heavy > 1) sound.play('thud', { v: 0.6 });
        if (!this.quiet) hud?.damage?.(e.deep ? 'FATAL' : Math.max(1, Math.round(this.lost[1 - e.by])), at, !mine, e.deep || e.spot === 'head' || e.spot === 'back');
        other.flash = 0.045; other.flashC = '#ffffff'; this.freeze(0.055 * heavy); eye.shake((mine ? 0.34 : 0.55) * heavy * hot); if (!mine) { this.flash('#c01020', 0.30 * hot, 0.16); } eye.kick = mine ? -2 : 2; if (!last) word(['ザシュッ', 'ズバッ', 'ザクッ'][Math.random() * 3 | 0], e.spot === 'back' ? 'BACK' : '', at, mine ? '#ffffff' : '#ff6a6a', 0.62 + 0.18 * heavy); arena.roar(0.35); break;
      }
      case 'punched': this.chest(other, at); if (!this.quiet) hud?.damage?.(Math.max(1, Math.round(this.lost[1 - e.by])), at, !mine); fx.star(at, 0.7, '#fff0c0', 0.15); sound.play('punch', { v: 0.8 }); this.freeze(0.04); eye.shake(0.3 * hot); word('ボカッ', '', at, '#fff0c0', 0.6); break;
      case 'kicked': this.chest(other, at); at.y -= 0.12; if (!this.quiet && this.lost[1 - e.by] >= 1) hud?.damage?.(Math.round(this.lost[1 - e.by]), at, !mine); fx.star(at, 1.1, '#fff0c0', 0.17); fx.ring(d.x, d.z, 1.9); fx.dust(d.x, d.z, 8); sound.play('thud', { v: 0.85 }); this.freeze(0.06); eye.shake(0.5 * hot); word('ドガッ', mine ? 'KICK' : 'KICKED', at, '#ffe9b8', 0.85); break;
      case 'beat': this.crossing(by, other, at); fx.sparks(at, dir, 14); fx.star(at, 0.7, '#ffe08a'); sound.play('clang', { v: 0.6, rate: 1.1 }); other.hitBlade(0.8); eye.shake(0.2 * hot); if (mine) word('カッ', 'HELD ON', at, '#ffe9b8', 0.6); break;
      case 'disarmed': by.bladeEnds(at, p1); at.copy(p1); fx.flare(at, 1.6, '#ffffff'); fx.sparks(at, tmp.set(0, 1, 0), 24); sound.play('clash', { v: 0.6, rate: 1.3 }); this.freeze(0.07); this.slowmo(0.4, 0.4 * hot); eye.shake(0.45 * hot); word('カラン', mine ? (e.why === 'grip' ? 'YOUR GRIP FAILED' : 'YOU LOST YOUR SWORD') : (e.why === 'grip' ? 'THEIR GRIP FAILED' : 'DISARMED'), this.chest(by, tmp), mine ? '#ff8a6a' : '#fff0c0', 1.0); arena.roar(0.7); sound.play('gasp', { v: 0.35 }); break;
      case 'armed': sound.play('clang', { v: 0.22, rate: 1.5 }); break;
      case 'patchStart': sound.play('bandage', { v: 0.6 }); sound.play('bandage', { v: 0.55, wait: 0.85 }); sound.play('bandage', { v: 0.5, wait: 1.7 }); break;
      case 'patched': this.chest(by, at); fx.motes(at, 18, '#a8ffcf', 0.8); fx.ring(f.x, f.z, 1.8, '#a8ffcf'); sound.play('perfect', { v: 0.18, rate: 0.75 }); if (mine) word('', 'BLEEDING STOPPED', at, '#a8ffcf', 0.7); break;
      case 'laststand': {
        this.chest(by, at); fx.ring(f.x, f.z, 5.5, '#ff5a30', 0.7); fx.ring(f.x, f.z, 3, '#ffb060', 0.5); fx.motes(at, 40, '#ff6a30', 2.2); fx.dust(f.x, f.z, 14, { size: 1.3, speed: 2.4, c: '#e0a890' }); sound.play('aura', { v: 0.95, vary: 0 }); sound.play('gasp', { v: 0.4 }); this.freeze(0.14); this.slowmo(0.22, 0.75 * hot); eye.shake(0.8 * hot); this.flash('#ff3a20', 0.55 * hot, 0.3); this.speedK = 1.1 * hot; this.aimLines(at); this.quiet || hud?.cutIn(this.cfg[e.by].who, mine); sound.mood(this.quiet ? 0 : 2); arena.roar(1); fx.pool(f.x, f.z, 0.42, 1.2); break;
      }
      case 'wouldDie': this.flash('#ffffff', 0.5, 0.12); break;
      case 'kill': this.kill(e); break;
    }
  }
  kill(e) {
    const { fx, sound, eye, arena, hud } = this.g, by = this.actors[e.by], d = this.actors[1 - e.by], hot = this.quiet ? 0.35 : 1, at = V(), heart = e.cause === 'heart'; d.rig.spot(heart ? 'heart' : 'left', at); dir.set(d.f.x - by.f.x, 0, d.f.z - by.f.z).normalize();
    sound.muffle(true, 0.05); arena.want = 1; const m = d.f.act.name === 'dead';
    if (heart) { fx.wound(at, tmp.copy(dir).setY(0.2), 1.9); fx.slash(at, 4.4, 0.35, '#ffffff', 0.4); this.impact = 0.17; this.freeze(this.quiet ? 0.08 : 0.24); this.slowmo(0.14, 1.25 * hot); sound.play('deep', { v: 1, vary: 0 }); eye.shake(0.5 * hot); }
    else { fx.slash(at, 3.4, -0.3, '#ffffff', 0.34); fx.ring(d.f.x, d.f.z, 4.4, '#ffffff', 0.5); this.impact = 0.12; this.freeze(this.quiet ? 0.08 : 0.18); this.slowmo(0.17, 1.15 * hot); eye.shake(0.55 * hot); sound.play('deep', { v: 0.75, rate: 0.8 }); this.flash('#ffffff', 0.4 * hot, 0.15); }
    if (!this.quiet) { this.speedK = 1; this.aimLines(at); eye.kick = -7; sound.play('donL', { v: 0.9, vary: 0 }); hud?.word('決着', 'FINAL BLOW', at, e.by === this.view ? '#ffe08a' : '#ff6a6a', 1.35); }
    sound.play('fall', { v: 0.8, wait: this.quiet ? 0.9 : heart ? 2.0 : 1.7, vary: 0 }); if (!this.quiet) { sound.play('cheer', { v: 0.55, wait: 1.1 }); sound.play('cheer', { v: 0.5, wait: 2.6, rate: 1.06 }); setTimeout(() => sound.muffle(false, 0.8), 2600); } else setTimeout(() => sound.muffle(false, 0.3), 1200);
    this.fallAt = this.t + 0.95; this.fallen = { x: d.f.x + dir.x * 0.35, z: d.f.z + dir.z * 0.35 }; setTimeout(() => { if (this.g.match === this) { fx.pool(this.fallen.x, this.fallen.z, heart ? 0.85 : 0.65, 6); fx.dust(this.fallen.x, this.fallen.z, 9, { size: 1.1 }); } }, this.quiet ? 900 : 2100);
  }
  chest(x, out) { x.rig.spot('heart', out); return out; }
  flash(c, a, t) { this.flashing = { c: new THREE.Color(c), a: this.g.calm ? a * 0.35 : a, t, left: t }; }
  aimLines(p) { const q = this.g.eye.project(p); if (!q.behind) this.focus = [q.x, 1 - q.y]; }
  // per-frame picture treatment; called after the camera has moved
  grade(real, S) {
    const x = S.fx, m = this.f[this.view], last = !this.quiet && m.last.active && !this.duel.over; let fl = 0; if (this.flashing) { const q = this.flashing; q.left -= real; fl = q.a * clamp(q.left / q.t, 0, 1); x.uFlash.value.set(q.c.r, q.c.g, q.c.b, fl); if (q.left <= 0) this.flashing = null; } else x.uFlash.value.w = 0;
    this.impact = Math.max(0, (this.impact || 0) - real); x.uImpact.value = this.g.calm ? 0 : this.impact > 0.11 ? 1 : this.impact > 0.06 ? 2 : this.impact > 0 ? 1 : 0; const run = m.running ? 0.18 : 0; x.uSpeed.value = Math.max(this.speedK, run); x.uFocus.value.set(this.speedK > 0.05 ? this.focus[0] : 0.5, this.speedK > 0.05 ? this.focus[1] : 0.52); x.uZoom.value = clamp(this.speedK, 0, 1) * 0.04;
    const low = this.quiet || this.duel.over ? 0 : clamp(1 - (m.blood / m.maxBlood) / 0.4, 0, 1); x.uVigCol.value.setRGB(lerp(0.10, 0.55, Math.max(low * 0.7, last ? 1 : 0)), 0.03, lerp(0.10, 0.06, low)); x.uVignette.value = 0.30 + low * 0.25 + (this.beat || 0) * 0.32 + (last ? 0.3 : 0); x.uSat.value += ((last ? 0.42 : 1 - low * 0.3) - x.uSat.value) * Math.min(1, real * 5); x.uTint.value.set(1, 0.24, 0.18, last ? 0.10 : 0);
  }
}
