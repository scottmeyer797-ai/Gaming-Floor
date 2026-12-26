// node tools/mocap-pick.mjs <folder made by "mocap.mjs ... --all"> [out.json]   -> picks the recording that matches each of our moves and writes moves/mocap.json (not in the repository)
import fs from 'node:fs'; import path from 'node:path'; import * as THREE from 'three';
// parts: [recording, from, to] played one after the other. hit: when it lands, at: when ours lands. lane: the two run next to each other instead of standing across the picture. note: what it is
const G = 'great-sword-', PICK = {
  diag: { parts: [[G + 'slash']], hit: 0.70, at: 0.80, note: 'Great Sword Slash 1' }, flat: { parts: [[G + 'slash-3']], hit: 0.88, at: 0.80, note: 'Great Sword Slash 3' }, rise: { parts: [[G + 'slash-2', 1.28, 2.35]], hit: 0.50, at: 0.80, note: 'Middle cut of Great Sword Slash 2' },
  over: { parts: [[G + 'slash-4']], hit: 0.74, at: 0.80, note: 'Closest match: Great Sword Slash 4, a head-high cut' }, sweep: { parts: [[G + 'slash-5']], hit: 0.55, at: 0.80, note: 'Closest match: Great Sword Slash 5, cut from one knee' }, spin: { parts: [[G + 'high-spin-attack']], hit: 1.12, at: 0.80, lane: 1, note: 'Great Sword High Spin Attack' },
  leap: { parts: [[G + 'jump-attack']], hit: 1.12, at: 1.30, lane: 1, note: 'Great Sword Jump Attack' }, combo: { parts: [[G + 'slash-2']], hit: 0.85, at: 0.80, lane: 1, note: 'Great Sword Slash 2, three cuts' },
  idle: { parts: [[G + 'idle']], loop: true, note: 'Great Sword Idle' }, walk: { parts: [[G + 'walk'], [G + 'walk-2']], at: 0.4, lane: 1, blade: false, note: 'Great Sword Walk, forward then back' }, circle: { parts: [[G + 'strafe-4'], [G + 'strafe-4'], [G + 'strafe-3'], [G + 'strafe-3'], [G + 'strafe-3']], at: 0.3, blade: false, deep: 1, note: 'Great Sword Strafe, both ways' },
  sprint: { parts: [[G + 'run-2'], [G + 'run-2'], [G + 'run-2'], [G + 'idle', 0, 0.8]], at: 0.4, lane: 1, blade: false, note: 'Great Sword Run' }, slide: { parts: [[G + 'slide-attack']], hit: 0.25, at: 0.5, lane: 1, note: 'Closest match: Great Sword Slide Attack' },
  guard: { parts: [[G + 'blocking'], [G + 'blocking-2'], [G + 'blocking-3']], at: 0.4, blade: false, note: 'Great Sword Blocking' }, kick: { parts: [[G + 'kick']], hit: 0.58, at: 0.72, blade: false, note: 'Great Sword Kick' },
  hurt: { parts: [[G + 'impact-2'], [G + 'impact-3']], hit: 0.12, at: 0.65, blade: false, note: 'Great Sword Impact 2 and 3' }, fall: { parts: [['two-handed-sword-death-2']], hit: 0.12, at: 0.9, blade: false, note: 'Two Handed Sword Death 2' },
};
const [dir, out = path.join(import.meta.dirname, '../moves/mocap.json')] = process.argv.slice(2), res = { bones: null, clips: {} }, a = new THREE.Quaternion(), b = new THREE.Quaternion(), FADE = 9;
for (const id in PICK) {
  const { parts, hit = 0, at = 0, ...o } = PICK[id], C = { n: 0, fps: 60, rot: [], pos: [], ank: [] }; let shift = [0, 0];
  for (const [name, t0 = 0, t1 = 99] of parts) {
    const j = JSON.parse(fs.readFileSync(path.join(dir, name + '.json'))), c = j.clips[name], N = j.bones.length; res.bones ??= j.bones; C.ankle ??= c.ankle; C.dir ??= c.dir; const k0 = Math.round(t0 * 60), k1 = Math.min(c.n - 1, Math.round(t1 * 60)), move = [0, 2].map((m, i) => C.n ? C.pos.at(m - 3) - c.pos[k0 * 3 + m] : -c.pos[k0 * 3 + m]);
    const last = C.n ? { rot: C.rot.slice(-N * 4), ank: C.ank.slice(-12), pos: C.pos.slice(-3) } : null;
    for (let k = k0 + (last ? 1 : 0); k <= k1; k++) {       // where two recordings meet, the first pose fades into the second
      const f = last ? Math.min(1, (k - k0) / FADE) : 1, s = f * f * (3 - 2 * f), mix = (v, w) => +(w + (v - w) * s).toFixed(4), off = m => m === 1 ? 0 : move[m >> 1];
      for (let i = 0; i < N; i++) { b.fromArray(c.rot, (k * N + i) * 4).normalize(); if (s < 1) b.copy(a.fromArray(last.rot, i * 4).normalize().slerp(b, s)); C.rot.push(...b.toArray().map(v => Math.round(v * 32000))); }
      for (let m = 0; m < 3; m++) { const v = c.pos[k * 3 + m] + off(m); C.pos.push(s < 1 ? mix(v, last.pos[m]) : +v.toFixed(4)); } for (let m = 0; m < 12; m++) { const v = c.ank[k * 12 + m] + off(m % 3); C.ank.push(s < 1 ? mix(v, last.ank[m]) : +v.toFixed(4)); } C.n++;
    }
  }
  res.clips[id] = { ...C, ...o, start: +Math.max(0, at - hit).toFixed(3), lead: +Math.max(0, hit - at).toFixed(3) };
}
fs.writeFileSync(out, JSON.stringify(res)); console.log(Object.keys(res.clips).length, 'moves', (fs.statSync(out).size / 1024 | 0) + ' KB');
