// The fight rules from docs/design_notes.md, checked one by one without any graphics. Run: npm test
import test from 'node:test'; import assert from 'node:assert/strict';
import { Duel, spotFromStar } from '../src/game/duel.js'; import { TEMPERS } from '../src/game/brain.js'; import { DISARM, FRONT_SPOTS, GUARD, LAST_STAND, PATCH, RACES, RING, STAMINA, WEAPONS } from '../src/game/rules.js';
import { fight } from './arena.mjs'; import { LADDER, ROSTER } from '../src/play/roster.js';

const never = () => 0.999;                                                   // no lucky disarms or slipped swords unless a test asks for them
const setup = (a = {}, b = {}, o = {}) => { const d = new Duel(a, b, { random: never, gap: 0.95, ...o }); return { d, a: d.f[0], b: d.f[1], log: [] }; };
const run = (s, sec, each) => { for (let i = 0; i < Math.round(sec * 120) && !s.stop; i++) { each?.(s); s.d.step(1 / 120); s.log.push(...s.d.takeEvents()); } return s; };
const saw = (s, type) => s.log.filter(e => e.type === type);
const strike = (s, spot, who = 'a') => { s[who].input.aim = spot; s[who].press('strike'); };

test('the heart plate stops the first heart strike, the next one kills at once, without a last stand', () => {
  const s = setup(); strike(s, 'heart'); run(s, 1.2); assert.equal(saw(s, 'plate').length, 1); assert.equal(s.b.blood, s.b.maxBlood); assert.equal(s.d.over, false);
  strike(s, 'heart'); run(s, 1.2); assert.equal(s.d.over, true); assert.equal(s.d.winner, 0); assert.equal(s.d.cause, 'heart'); assert.equal(saw(s, 'laststand').length, 0);
});
test('a greatsword breaks the plate and still wounds', () => { const s = setup({ weapon: 'great' }); strike(s, 'heart'); run(s, 1.4); assert.equal(saw(s, 'plate')[0].broken, true); assert.ok(s.b.blood < s.b.maxBlood); assert.equal(s.d.over, false); });
test('a guard on the right spot stops a strike, a guard on another spot does not', () => {
  for (const [guard, hurt] of [['left', false], ['head', true]]) { const s = setup(); s.b.input.guard = true; s.b.input.aim = guard; run(s, 0.5); strike(s, 'left'); run(s, 1); assert.equal(s.b.wounds.length > 0, hurt, guard); assert.equal(saw(s, 'block').length, hurt ? 0 : 1); }
});
test('meeting the blade late is a perfect block and leaves the attacker open', () => {
  const s = setup(); strike(s, 'left'); run(s, 1, () => { const t = s.a.act; if (t.name === 'strike' && t.wind - t.t < 0.15) { s.b.input.guard = true; s.b.input.aim = 'left'; } }); assert.equal(saw(s, 'perfect').length, 1);
  assert.equal(s.b.stats.perfect, 1); assert.equal(s.b.edge, 100, 'a perfect block does not wear the blade');
});
test('ordinary blocks wear the blade, and a worn blade lets part of the cut through', () => {
  const s = setup(); s.b.input.guard = true; s.b.input.aim = 'left'; run(s, 0.5); strike(s, 'left'); run(s, 1); assert.ok(s.b.edge < 100); s.b.edge = 1; s.b.stamina = 100; strike(s, 'left'); run(s, 1); assert.ok(s.b.blood < s.b.maxBlood);
});
test('a strike from behind cannot be guarded', () => { const s = setup(); s.b.yaw = 0; s.b.input.guard = true; s.b.input.aim = 'heart'; s.b.act = { name: 'stagger', t: 0, dur: 9, why: 'kick' }; strike(s, 'heart'); run(s, 0.6); assert.equal(saw(s, 'hit')[0].spot, 'back'); assert.equal(s.d.over, false); });
test('stamina runs low but never out, and a tired fighter is slower', () => { const s = setup(); run(s, 12, () => { s.a.press('strike'); s.b.x = 5; }); assert.ok(s.a.stamina >= STAMINA.floor); const fresh = setup().d; const v = fresh.speed(fresh.f[0]); fresh.f[0].stamina = 10; assert.ok(fresh.speed(fresh.f[0]) < v); });
test('more open wounds bleed out faster than their sum', () => { const { a } = setup(); a.wounds = [{ spot: 'left', bleed: 1 }]; const one = a.bleedRate; a.wounds.push({ spot: 'right', bleed: 1 }); assert.ok(a.bleedRate > 2 * one); });
test('bleeding out gives one last stand; when it ends the fighter dies', () => {
  const s = setup({}, {}, { gap: 4 }); s.b.wounds = [{ spot: 'left', bleed: 2 }]; s.b.blood = 1; run(s, 1); assert.equal(s.b.last.active, true); assert.equal(s.d.over, false); run(s, LAST_STAND.time + 0.5); assert.equal(s.d.over, true); assert.equal(s.d.cause, 'laststand');
});
test('patching up during the last stand saves the fighter, but only once', () => {
  const s = setup({}, {}, { gap: 4 }); s.b.wounds = [{ spot: 'left', bleed: 2 }]; s.b.blood = 1; run(s, 1); s.b.input.patch = true; run(s, PATCH.time + 0.3); s.b.input.patch = false; assert.equal(s.b.last.active, false); assert.equal(s.b.blood > 0, true); assert.equal(s.b.bandages, PATCH.bandages - 1);
  s.b.wounds = [{ spot: 'left', bleed: 2 }]; s.b.blood = 1; run(s, 1.5); assert.equal(s.d.over, true);
});
test('letting go of the bandage too early wastes the time but not the bandage', () => { const s = setup({}, {}, { gap: 4 }); s.a.wounds = [{ spot: 'left', bleed: 0.2 }]; s.a.input.patch = true; run(s, PATCH.time * 0.7); s.a.input.patch = false; run(s, 0.2); assert.equal(s.a.wounds.length, 1); assert.equal(s.a.bandages, PATCH.bandages); });
test('raising the guard during the wind-up turns the strike into a feint', () => { const s = setup(); strike(s, 'left'); run(s, 0.12); s.a.input.guard = true; run(s, 0.6); assert.equal(saw(s, 'feint').length, 1); assert.equal(s.b.wounds.length, 0); });
test('a sidestep makes the strike miss; a slide does not save the thighs', () => {
  const at = (spot, key) => { const s = setup(); strike(s, spot); run(s, 0.8, () => { const t = s.a.act; if (t.name === 'strike' && !t.landed && t.wind - t.t < 0.12 && s.b.act.name === 'idle') { Object.assign(s.b.input, key); s.b.press('dodge'); } }); return s; };
  assert.equal(at('left', { mx: 1, mz: 0 }).b.wounds.length, 0); assert.equal(at('lthigh', { mx: 0, mz: 1 }).b.wounds.length, 1);
});
test('a kick breaks a guard', () => { const s = setup({}, {}, { gap: 0.7 }); s.b.input.guard = true; s.b.input.aim = 'heart'; run(s, 0.4); s.a.press('kick'); run(s, 0.4); assert.equal(saw(s, 'kicked').length, 1); assert.equal(s.b.act.name, 'stagger'); });
test('disarming works about 30% of the time on a fresh foe and 70% on an exhausted one; a block slips about 1 in 100 when fresh', () => {
  const { d, b } = setup(); assert.ok(Math.abs(d.disarmChance(b) - DISARM.fresh) < 1e-9); assert.ok(Math.abs(d.slipChance(b) - 0.01) < 1e-9); b.stamina = STAMINA.floor; assert.ok(Math.abs(d.disarmChance(b) - DISARM.tired) < 1e-9); assert.ok(d.slipChance(b) > 0.05);
});
test('a disarmed fighter can walk to the sword and pick it up again', () => {
  const s = setup({}, {}, { random: () => 0.01 }); s.a.press('disarm'); run(s, 1.2); assert.equal(s.b.armed, false); assert.ok(s.b.sword); run(s, 5, () => { if (s.b.sword) { const y = Math.atan2(s.b.sword.x - s.b.x, s.b.sword.z - s.b.z) - s.d.toFoe(s.b); s.b.input.mx = -Math.sin(y); s.b.input.mz = Math.cos(y); } else s.b.input.mx = s.b.input.mz = 0; }); assert.equal(s.b.armed, true);
});
test('thin swords are quicker, big swords cut deeper', () => { assert.ok(WEAPONS.thin.windup < WEAPONS.long.windup && WEAPONS.long.windup < WEAPONS.great.windup); assert.ok(WEAPONS.thin.cut < WEAPONS.long.cut && WEAPONS.long.cut < WEAPONS.great.cut); });
test('races: the elf is quickest, the orc strongest, the dwarf hardest to reach', () => { const r = RACES; for (const k of ['human', 'dwarf', 'orc']) { assert.ok(r.elf.speed > r[k].speed); if (k !== 'orc') assert.ok(r.orc.power > r[k].power); if (k !== 'dwarf') assert.ok(r.dwarf.target < r[k].target); } });
test('pointing: the side you push is the side you see, for striking and for guarding', () => {
  assert.equal(spotFromStar(0, 1, false, 'heart'), 'head'); assert.equal(spotFromStar(0, 0, false, 'head'), 'heart'); assert.equal(spotFromStar(1, 0.1, false, 'heart'), 'left', 'their left is on your right'); assert.equal(spotFromStar(1, 0.1, true, 'heart'), 'right', 'your right is on your right');
  assert.equal(spotFromStar(-0.7, -0.8, false, 'heart'), 'rthigh'); assert.equal(spotFromStar(-0.7, -0.8, true, 'heart'), 'lthigh');
});
test('every ladder duel ends, with both fighters inside the ring and every number still a number', () => {
  for (const l of LADDER) for (let k = 0; k < 12; k++) { const r = fight({ temper: TEMPERS.elf, race: Object.keys(RACES)[k % 4], weapon: Object.keys(WEAPONS)[k % 3] }, { race: ROSTER[l.who].race, weapon: ROSTER[l.who].weapon, temper: TEMPERS[l.temper], tell: l.tell, level: l.level }, k * 31 + 3); assert.notEqual(r.winner, null, l.who); for (const f of r.duel.f) { assert.ok(Math.hypot(f.x, f.z) < RING + 0.6); for (const v of [f.x, f.z, f.yaw, f.blood, f.stamina]) assert.ok(Number.isFinite(v)); } }
});
test('the lesson keeps both fighters alive', () => { const s = setup({}, {}, { immortal: 'both' }); for (let i = 0; i < 14; i++) { strike(s, FRONT_SPOTS[i % 6]); run(s, 0.9); } assert.equal(s.d.over, false); assert.ok(s.b.blood > 0); assert.ok(saw(s, 'wouldDie').length > 0); assert.ok(GUARD.perfect < 0.25); });
// ---- bow, knives, staff, shield
test('an arrow takes time to arrive, can be dodged on the way, and can be guarded', () => {
  for (const how of ['nothing', 'dodge', 'guard']) { const s = setup({ weapon: 'bow' }, {}, { gap: 3 }); strike(s, 'left'); let out = null; run(s, 1.6, ({ d, a, b }) => { const shot = d.flying(a); if (shot) out ??= shot.at - d.time; if (how === 'dodge' && shot && shot.at - d.time < 0.12) { b.input.mx = 1; b.press('dodge'); } if (how === 'guard') { b.input.guard = true; b.input.aim = 'left'; } });
    assert.ok(out > 0.15, 'time in the air'); assert.equal(saw(s, 'loose').length, 1); assert.equal(s.b.wounds.length, how === 'nothing' ? 1 : 0, how); if (how === 'dodge') assert.equal(saw(s, 'evade').length, 1); if (how === 'guard') assert.equal(saw(s, 'block').length, 1); }
});
test('up close a bow and a staff can only hit with the wood', () => { for (const weapon of ['bow', 'staff']) { const s = setup({ weapon }); strike(s, 'left'); run(s, 1.2); assert.equal(saw(s, 'loose').length, 0); assert.equal(s.a.stats.landed, 1); } });
test('the disarm button is the slow strong shot from afar', () => { const hurt = big => { const s = setup({ weapon: 'staff' }, {}, { gap: 3 }); s.a.input.aim = 'left'; s.a.press(big ? 'disarm' : 'strike'); run(s, 2.4); return s.b.maxBlood - s.b.blood; }; assert.ok(hurt(true) > hurt(false) * 1.4); });
test('a shield covers heart and ribs with one guard, but not the head', () => { for (const [spot, hurt] of [['left', 0], ['right', 0], ['head', 1]]) { const s = setup({}, { weapon: 'shield' }); s.b.input.guard = true; s.b.input.aim = 'heart'; run(s, 0.5); strike(s, spot); run(s, 1); assert.equal(s.b.wounds.length, hurt, spot); } });
test('the computer finishes its fights with every weapon', () => { for (const weapon of Object.keys(WEAPONS)) for (let i = 0; i < 6; i++) assert.notEqual(fight({ weapon, temper: TEMPERS.elf }, { weapon: 'long', temper: TEMPERS.orc }, i + 1).winner, null, weapon); });
