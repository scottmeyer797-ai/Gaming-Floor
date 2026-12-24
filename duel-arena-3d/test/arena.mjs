// Computer against computer, many duels. Usage: node test/arena.mjs [duels per pairing]
import { Duel, seeded } from '../src/game/duel.js';
import { Brain, TEMPERS } from '../src/game/brain.js';
export function fight(a, b, seed, limit = 240) {
  const d = new Duel(a, b, { seed }), brains = d.f.map((f, i) => new Brain(d, f, (i ? b : a).temper, d.random));
  const seen = {};
  while (!d.over && d.time < limit) {
    brains.forEach(x => x.update()); d.step(1 / 60);
    for (const e of d.takeEvents()) seen[e.type] = (seen[e.type] || 0) + 1;
  }
  return { winner: d.winner, time: d.time, cause: d.cause, seen, duel: d };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const n = +process.argv[2] || 200, T = TEMPERS.elf, races = ['human', 'elf', 'dwarf', 'orc'], weapons = ['thin', 'long', 'great'];
  const run = (A, B) => { let w = 0, t = 0, un = 0; const c = {}; for (let i = 0; i < n; i++) { const r = fight(A, B, i * 7 + 1); if (r.winner === null) un++; else if (r.winner === 0) w++; t += r.time; c[r.cause] = (c[r.cause] || 0) + 1; } return { w: w / n, t: t / n, un, c }; };
  console.log('race vs human (longsword, same skill)');
  for (const r of races) { const x = run({ race: r, temper: T }, { temper: T }); console.log(' ', r.padEnd(6), (x.w * 100).toFixed(0) + '%', x.t.toFixed(0) + 's', JSON.stringify(x.c), 'unfinished', x.un); }
  console.log('weapon vs longsword (human, same skill)');
  for (const w of weapons) { const x = run({ weapon: w, temper: T }, { temper: T }); console.log(' ', w.padEnd(6), (x.w * 100).toFixed(0) + '%', x.t.toFixed(0) + 's', JSON.stringify(x.c), 'unfinished', x.un); }
}
