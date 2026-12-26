// node tools/mocap-live.mjs <folder with one-handed sword recordings> <folder with great sword recordings> [out.json]
// Collects the recordings the fight itself plays (stance, steps in every direction, kick, being hit, falling) into moves/live.json (not in the repository; see README).
import fs from 'node:fs'; import path from 'node:path';
const S = 'sword-and-shield-', G = 'great-sword-', [one, great, out = path.join(import.meta.dirname, '../moves/live.json')] = process.argv.slice(2);
// one: thin and long swords, great: great swords. name: [recording, from, to]. walk and run hold the four directions; hit: when a kick lands
const SETS = {
  one: { dir: one, idle: [S + 'idle-4'], walk: { fwd: [S + 'walk'], back: [S + 'walk-2'], left: [S + 'strafe-2'], right: [S + 'strafe'] }, run: { fwd: [S + 'run'], back: [S + 'run-2'], left: [S + 'strafe-3'], right: [S + 'strafe-4'] }, kick: [S + 'kick', 0.1], kickHit: 0.48, hurt: [[S + 'impact-3', 0.05], [S + 'impact-2', 0.03]], death: [S + 'death', 0.05] },
  great: { dir: great, idle: [G + 'idle'], walk: { fwd: [G + 'walk'], back: [G + 'walk-2'], left: [G + 'strafe'], right: [G + 'strafe-2'] }, run: { fwd: [G + 'run-2'], back: [G + 'run'], left: [G + 'strafe-3'], right: [G + 'strafe-4'] }, kick: [G + 'kick', 0.12], kickHit: 0.46, hurt: [[G + 'impact-3', 0.05], [G + 'impact-2', 0.05]], death: ['two-handed-sword-death', 0.05] },
};
const res = { bones: null, sets: {} };
for (const id in SETS) {
  const { dir, kickHit, ...set } = SETS[id], clip = ([name, t0 = 0, t1 = 99]) => {
    const j = JSON.parse(fs.readFileSync(path.join(dir, name + '.json'))), c = j.clips[name], N = j.bones.length, a = Math.round(t0 * 60), b = Math.min(c.n - 1, Math.round(t1 * 60)); res.bones ??= j.bones; res.ankle ??= c.ankle; res.dir ??= c.dir;
    return { n: b - a + 1, rot: c.rot.slice(a * N * 4, (b + 1) * N * 4), pos: c.pos.slice(a * 3, (b + 1) * 3), ank: c.ank.slice(a * 12, (b + 1) * 12) };
  }, deep = v => Array.isArray(v) ? Array.isArray(v[0]) ? v.map(clip) : clip(v) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clip(x)]));
  res.sets[id] = { kickHit, ...Object.fromEntries(Object.entries(set).map(([k, v]) => [k, deep(v)])) };
}
fs.writeFileSync(out, JSON.stringify(res)); console.log(path.relative(process.cwd(), out), (fs.statSync(out).size / 1024 | 0) + ' KB');
