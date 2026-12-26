// node tools/mocap-pick.mjs <folder made by "mocap.mjs ... --all"> [out.json]   -> picks the recording that matches each of our moves and writes moves/mocap.json (not in the repository)
import fs from 'node:fs'; import path from 'node:path'; import * as THREE from 'three';
// parts: [recording, from, to] played one after the other. rate: how much faster than recorded. hit: when it lands, in seconds of the first recording, at: when ours lands.
// near: how far from the opponent the fighter should be when it lands. note: what it is. Only recordings made with a one-handed sword are used: great sword ones swing far too slowly for ours.
const S = 'sword-and-shield-', PICK = {
  diag: { parts: [[S + 'slash', 0.15]], hit: 0.60, at: 0.80, near: 1.5, rate: 1.15, note: 'Sword And Shield Slash' },
  flat: { parts: [[S + 'attack-3', 0.25, 1.05], [S + 'idle-4', 0, 0.7]], hit: 0.76, at: 0.80, near: 1.7, rate: 1.1, note: 'Sword And Shield Attack 3' },
  rise: { parts: [[S + 'slash-3', 0.3]], hit: 0.83, at: 0.80, near: 1.4, rate: 1.15, note: 'Sword And Shield Slash 3' },
  over: { parts: [[S + 'slash-4', 0.6]], hit: 1.39, at: 0.80, near: 1.4, rate: 1.15, note: 'Sword And Shield Slash 4, a short jump into a straight downward cut' },
  sweep: { parts: [[S + 'slash-5', 0.1]], hit: 0.58, at: 0.80, near: 1.4, rate: 1.1, note: 'Closest match: Sword And Shield Slash 5, cut from one knee' },
  spin: { parts: [[S + 'attack-2']], hit: 0.55, at: 0.80, near: 1.5, note: 'Sword And Shield Attack 2, a turning cut' },
  leap: { parts: [[S + 'attack', 0.2]], hit: 1.15, at: 1.30, near: 1.4, rate: 1.1, note: 'Sword And Shield Attack, a high jump' },
  combo: { parts: [[S + 'slash-2', 0.3, 1.5], [S + 'attack-3', 0.45, 1.05], [S + 'idle-4', 0, 0.7]], hit: 0.66, at: 0.80, near: 2.0, rate: 1.15, note: 'Sword And Shield Slash 2 into Attack 3' },
  idle: { parts: [[S + 'idle-4']], loop: true, note: 'Sword And Shield Idle 4' }, walk: { parts: [[S + 'walk'], [S + 'walk-2']], at: 0.4, rate: 1.2, blade: false, note: 'Sword And Shield Walk, forward then back' },
  circle: { parts: [[S + 'strafe'], [S + 'strafe'], [S + 'strafe-2'], [S + 'strafe-2']], at: 0.3, rate: 1.3, blade: false, note: 'Sword And Shield Strafe, both ways' },
  sprint: { parts: [[S + 'run'], [S + 'run'], [S + 'run'], [S + 'idle-4', 0, 1]], at: 0.4, rate: 1.35, blade: false, note: 'Sword And Shield Run' },
  side: { parts: [[S + 'strafe-4', 0, 0.55], [S + 'idle-4', 0, 1]], at: 0.42, rate: 1.6, blade: false, note: 'Closest match: Sword And Shield Strafe 4, one quick step across' }, back: { parts: [[S + 'run-2', 0, 0.45], [S + 'idle-4', 0, 1]], at: 0.42, rate: 1.4, blade: false, note: 'Closest match: Sword And Shield Run 2, backwards' },
  kick: { parts: [[S + 'kick', 0.1]], hit: 0.58, at: 0.72, near: 1.05, rate: 1.1, blade: false, note: 'Sword And Shield Kick' }, hurt: { parts: [[S + 'impact-3'], [S + 'impact-2']], hit: 0.08, at: 0.65, blade: false, note: 'Sword And Shield Impact 3 and 2' },
  fall: { parts: [[S + 'death']], hit: 0.08, at: 0.9, rate: 1.1, blade: false, note: 'Sword And Shield Death' },
};
export function join(PICK, dir, out) {
const res = { bones: null, clips: {} }, a = new THREE.Quaternion(), b = new THREE.Quaternion(), FADE = 9;
for (const id in PICK) {
  const { parts, hit: land = 0, at = 0, rate = 1, ...o } = PICK[id], hit = Math.max(0, land - (parts[0][1] || 0)) / rate, C = { n: 0, fps: 60 * rate, rot: [], pos: [], ank: [] }; let shift = [0, 0];
  for (const [name, t0 = 0, t1 = 99] of parts) {
    const j = JSON.parse(fs.readFileSync(path.join(dir, name + '.json'))), c = j.clips[name], N = j.bones.length; res.bones ??= j.bones; C.ankle ??= c.ankle; C.dir ??= c.dir; const k0 = Math.round(t0 * 60), k1 = Math.min(c.n - 1, Math.round(t1 * 60)), move = [0, 2].map((m, i) => C.n ? C.pos.at(m - 3) - c.pos[k0 * 3 + m] : -c.pos[k0 * 3 + m]);
    const last = C.n ? { rot: C.rot.slice(-N * 4), ank: C.ank.slice(-12), pos: C.pos.slice(-3) } : null;
    for (let k = k0 + (last ? 1 : 0); k <= k1; k++) {       // where two recordings meet, the first pose fades into the second
      const f = last ? Math.min(1, (k - k0) / FADE) : 1, s = f * f * (3 - 2 * f), mix = (v, w) => +(w + (v - w) * s).toFixed(4), off = m => m === 1 ? 0 : move[m >> 1];
      for (let i = 0; i < N; i++) { b.fromArray(c.rot, (k * N + i) * 4).normalize(); if (s < 1) b.copy(a.fromArray(last.rot, i * 4).normalize().slerp(b, s)); C.rot.push(...b.toArray().map(v => Math.round(v * 32000))); }
      for (let m = 0; m < 3; m++) { const v = c.pos[k * 3 + m] + off(m); C.pos.push(s < 1 ? mix(v, last.pos[m]) : +v.toFixed(4)); } for (let m = 0; m < 12; m++) { const v = c.ank[k * 12 + m] + off(m % 3); C.ank.push(s < 1 ? mix(v, last.ank[m]) : +v.toFixed(4)); } C.n++;
    }
  }
  res.clips[id] = { ...C, ...o, hit: +hit.toFixed(3), start: +Math.max(0, at - hit).toFixed(3), lead: +Math.max(0, hit - at).toFixed(3) };
}
fs.writeFileSync(out, JSON.stringify(res)); console.log(Object.keys(res.clips).length, 'moves', (fs.statSync(out).size / 1024 | 0) + ' KB');
}
if (process.argv[1] === import.meta.filename) join(PICK, process.argv[2], process.argv[3] || path.join(import.meta.dirname, '../moves/mocap.json'));
