// Plays recorded motion on one of our fighters. The recording holds how far each bone has turned from standing with the arms out;
// our fighters are sculpted in a different resting pose and with other proportions, so bones are lined up first, and feet and hands are then put exactly where they belong.
import * as THREE from 'three';
import { carry, bend } from './rig.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), X = V(1, 0, 0), Z = V(0, 0, 1), clamp = THREE.MathUtils.clamp;

// turn that takes each of our resting bones onto the recording's resting bone. dir: which way those point
export function rest(rig, bones, dir) {
  const A = {}; for (const n of bones) A[n] = Q();
  for (const s of ['L', 'R']) {
    const g = s === 'L' ? 1 : -1, J = rig.J, D = V(J.dir[0] * g, J.dir[1], J.dir[2]), F = V(J.fdir[0] * g, J.fdir[1], J.fdir[2]), hinge = V().crossVectors(D, Z).normalize(), at = n => V(...dir[n]), leg = (a, b) => V().subVectors(rig.bind[rig.b(b + s)], rig.bind[rig.b(a + s)]).normalize();
    carry(D, hinge, at('arm' + s), V().crossVectors(at('arm' + s), Z), A['arm' + s]); carry(F, hinge, at('fore' + s), V().crossVectors(at('fore' + s), Z), A['fore' + s]); carry(Z, F, Z, at('hand' + s), A['hand' + s]);
    carry(leg('thigh', 'shin'), X, at('thigh' + s), X, A['thigh' + s]); carry(leg('shin', 'foot'), X, at('shin' + s), X, A['shin' + s]);
  } return A;
}
export class Mocap {
  constructor(data) { this.bones = data.bones; this.clips = data.clips; }
  has(id) { return !!this.clips[id]; }
  // t: seconds into the clip. o: { x, z, yaw, stay, apart }; apart: each hand holds its own thing; stay keeps the fighter over its spot
  pose(rig, id, t, dt, o) {
    const c = this.clips[id], f = clamp(t * c.fps, 0, c.n - 1.001), i = f | 0, k = f - i, N = this.bones.length, b = rig.b, A = (c.A ||= new Map()).get(rig) || c.A.set(rig, rest(rig, this.bones, c.dir)).get(rig), q = Q(), r = Q(), kl = rig.bind[0].y, yaw = Q().setFromAxisAngle(V(0, 1, 0), o.yaw - (c.turn || 0));
    const read = (a, j, w, out) => out.set(...[0, 1, 2].map(m => a[(i * w + j) * 3 + m] * (1 - k) + a[((i + 1) * w + j) * 3 + m] * k)), base = V(c.pos[0], 0, c.pos[2]); if (o.stay) { read(c.pos, 0, 1, base); base.y = 0; }
    const at = v => v.sub(base).multiplyScalar(kl).applyQuaternion(yaw).add(rig.root);
    rig.time += dt; rig.root.set(o.x, 0, o.z); rig.rootQ.setFromAxisAngle(V(0, 1, 0), o.yaw); rig.aimQ.copy(rig.rootQ); rig.yaw = o.yaw;
    const R = {}; this.bones.forEach((n, j) => { q.fromArray(c.rot, (i * N + j) * 4); r.fromArray(c.rot, ((i + 1) * N + j) * 4); R[n] = Q().copy(q.normalize()).slerp(r.normalize(), k).premultiply(yaw); });
    rig.pos[0].copy(at(read(c.pos, 0, 1, V()))); rig.rot[0].copy(R.root);
    this.bones.forEach(n => { if (n !== 'root' && !/^(thigh|shin|foot|toe)/.test(n)) rig.put(b(n), Q().copy(R[n]).multiply(A[n])); });
    ['L', 'R'].forEach((s, j) => {                          // legs: the ankle goes where the recorded ankle was, so a planted foot stays planted
      const th = b('thigh' + s), sh = b('shin' + s), ft = b('foot' + s), hip = rig.put(th, R.root), goal = at(read(c.ank, j, 4, V())), kn = V(), en = V(); goal.y += rig.bind[ft].y - c.ankle * kl;
      const d = V(...c.dir['thigh' + s]).applyQuaternion(R['thigh' + s]), e = V(...c.dir['shin' + s]).applyQuaternion(R['shin' + s]), side = V(1, 0, 0).applyQuaternion(R['thigh' + s]), pole = V().subVectors(d, e); if (pole.length() < 0.25) pole.crossVectors(d, side).negate();
      bend(hip, goal, rig.thigh, rig.shin, pole, kn, en); const d1 = V().subVectors(kn, hip).normalize(), d2 = V().subVectors(en, kn).normalize(), rest = (p, n) => V().subVectors(rig.bind[n], rig.bind[p]).normalize();
      carry(rest(th, sh), X, d1, side, rig.rot[th]); rig.put(sh, carry(rest(sh, ft), X, d2, side, Q())); rig.put(ft, R['foot' + s]); rig.put(b('toe' + s), R['toe' + s]);
    });
    // the sword sits in the right hand, and the left hand closes on the hilt when the recorded hands are together
    const S = rig.sword, h = b('handR'); S.dir.set(0, 0, 1).applyQuaternion(R.handR); S.edge.set(...c.dir.handR).applyQuaternion(R.handR); S.pos.copy(rig.pos[h]).addScaledVector(S.edge, rig.handOut);
    const gl = read(c.ank, 2, 4, V()), gr = read(c.ank, 3, 4, V()), two = 1 - THREE.MathUtils.smoothstep(gl.distanceTo(gr), 0.22, 0.36);
    if (two > 0.01 && !o.apart) {
      const a = b('armL'), fo = b('foreL'), ha = b('handL'), J = rig.J, D = V(...J.dir), F = V(...J.fdir), hinge = V().crossVectors(D, Z).normalize(), old = V().copy(rig.pos[ha]), el = V(), en = V();
      const grip = V().copy(S.pos).addScaledVector(S.dir, -0.105 * Math.min(1.15, rig.ka)), out = V(...c.dir.handL).applyQuaternion(R.handL); out.addScaledVector(S.dir, -out.dot(S.dir)).normalize(); const goal = grip.addScaledVector(out, -rig.handOut).lerp(old, 1 - two), pole = V().subVectors(rig.pos[fo], rig.pos[a]).sub(V().subVectors(old, rig.pos[a]).multiplyScalar(0.5));
      bend(rig.pos[a], goal, rig.arm, rig.fore, pole, el, en); const d1 = V().subVectors(el, rig.pos[a]).normalize(), d2 = V().subVectors(en, el).normalize(), ax = V().crossVectors(d1, d2); if (ax.lengthSq() < 1e-4) ax.crossVectors(d1, pole).negate(); ax.normalize();
      carry(D, hinge, d1, ax, rig.rot[a]); rig.put(fo, carry(F, hinge, d2, ax, Q())); const hq = carry(Z, F, S.dir, out, Q()); rig.put(ha, Q().copy(R.handL).multiply(A.handL).slerp(hq, two));
    }
    S.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(S.dir, S.edge), S.dir, S.edge)); 
    const O = rig.off, hl = b('handL'); O.dir.set(0, 0, 1).applyQuaternion(R.handL); O.edge.set(...c.dir.handL).applyQuaternion(R.handL); O.pos.copy(rig.pos[hl]).addScaledVector(O.edge, rig.handOut); O.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(O.dir, O.edge), O.dir, O.edge));
    rig.springs(dt); rig.write();
  }
}
