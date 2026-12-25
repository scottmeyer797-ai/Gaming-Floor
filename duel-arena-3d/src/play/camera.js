// The camera: over the right shoulder with the foe locked in view, or through the fighter's own eyes. Plus staged shots for intros and endings.
import * as THREE from 'three';
import { clamp, lerp, wrap } from '../game/duel.js';
const V = () => new THREE.Vector3(), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), n1 = t => Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.7 + 1) * 0.4;
const a = V(), b = V(), c = V();
export class Eye {
  constructor(camera) { this.cam = camera; this.first = false; this.yaw = 0; this.pos = V(); this.look = V(); this.trauma = 0; this.kick = 0; this.fov = 50; this.t = 0; this.lean = [0, 0]; this.mix = 0; this.shot = null; this.cut = true; this.punch = V(); this.near = 0; this.calm = false; }
  shake(k) { this.trauma = Math.min(1, this.trauma + (this.calm ? k * 0.35 : k)); }
  // a staged shot: fn(t, pos, look) fills in where to stand and look, returns fov
  stage(fn) { this.shot = fn ? { fn, t: 0 } : null; if (!fn) this.cut = true; }
  update(dt, me, foe, aim) {                                   // me, foe: Actor
    this.t += dt; const cam = this.cam; let fov, roll = 0;
    if (this.shot) { this.shot.t += dt; fov = this.shot.fn(this.shot.t, this.pos, this.look) || 45; this.cut = true; roll = this.shot.roll || 0; }
    else {
      const f = me.f, e = foe.f, want = Math.atan2(e.x - f.x, e.z - f.z), dist = Math.hypot(e.x - f.x, e.z - f.z);
      if (this.cut) { this.yaw = want; this.h = me.head.y; } const dy = wrap(want - this.yaw), speed = clamp(Math.abs(dy) * 7, 0, 7.5); this.yaw = wrap(this.yaw + clamp(dy, -speed * dt, speed * dt));
      const s = Math.sin(this.yaw), k = Math.cos(this.yaw), rx = -k, rz = s;                                   // right-hand side
      this.h = damp(this.h, me.head.y, 7, dt); this.lean[0] = damp(this.lean[0], aim ? aim[0] : 0, 6, dt); this.lean[1] = damp(this.lean[1], aim ? aim[1] : 0, 6, dt);
      if (this.first) {                                       // the head bobs less than the body does, and leans into the chosen side
        a.copy(me.head); a.y += 0.10; const low = f.act.name === 'dodge' || f.act.name === 'patch' || f.act.name === 'dead' || f.act.name === 'grab'; const tx = lerp(f.x, a.x, 0.62) + s * 0.10, tz = lerp(f.z, a.z, 0.62) + k * 0.10, ty = low ? a.y : lerp(this.h + 0.10, a.y, 0.35);
        b.set(tx + rx * this.lean[0] * 0.13, ty - Math.abs(this.lean[0]) * 0.03 + Math.min(0, this.lean[1]) * 0.05, tz + rz * this.lean[0] * 0.13); if (this.cut) this.pos.copy(b); else this.pos.lerp(b, 1 - Math.exp(-26 * dt));
        c.set(lerp(f.x + s * 3, e.x, 0.9), foe.head.y - 0.36, lerp(f.z + k * 3, e.z, 0.9)); if (this.cut) this.look.copy(c); else this.look.lerp(c, 1 - Math.exp(-13 * dt)); fov = 64; roll = -this.lean[0] * 0.055;
      } else {
        const near = 1 - clamp((dist - 1.4) / 1.8, 0, 1), back = lerp(2.26, 1.98, near) + clamp(dist - 2, 0, 5) * 0.14 + (f.running ? 0.35 : 0), side = lerp(1.18, 1.62, near), up = this.h * 0.52 + 0.86 + near * 0.10 + clamp(dist - 3, 0, 4) * 0.03;   // steps out to the side as they close, so your own back never hides the foe
        b.set(f.x - s * back + rx * side, up, f.z - k * back + rz * side); const r = Math.hypot(b.x, b.z); if (r > 11.9) { b.x *= 11.9 / r; b.z *= 11.9 / r; b.y += clamp(r - 11.9, 0, 2) * 0.35; }
        const q = lerp(0.95, 0.72, clamp((dist - 1.5) / 4, 0, 1)); c.set(lerp(f.x, e.x, q) + rx * (0.10 + this.lean[0] * 0.05), lerp(this.h, foe.head.y, 0.6) * 0.60 + 0.16, lerp(f.z, e.z, q) + rz * (0.10 + this.lean[0] * 0.05));
        if (this.cut) { this.pos.copy(b); this.look.copy(c); } else { this.pos.lerp(b, 1 - Math.exp(-9 * dt)); this.look.lerp(c, 1 - Math.exp(-11 * dt)); } fov = 50 - clamp(dist - 3, 0, 5) * 0.9;
      }
      this.cut = false;
    }
    this.trauma = Math.max(0, this.trauma - dt * 1.9); this.kick = damp(this.kick, 0, 9, dt); const q = this.trauma * this.trauma, T = this.t * 26;
    cam.position.copy(this.pos); cam.position.x += n1(T) * q * 0.11; cam.position.y += n1(T + 40) * q * 0.09; cam.position.z += n1(T + 80) * q * 0.11; cam.up.set(0, 1, 0); cam.lookAt(this.look); if (roll || q) cam.rotateZ(roll + n1(T + 20) * q * 0.035);
    this.fov = this.shot ? fov : damp(this.fov, fov, 6, dt); cam.fov = this.fov + this.kick; cam.near = this.first && !this.shot ? 0.04 : 0.08; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  // where a world point lands on the screen, 0..1 with y down; behind = true when it is behind the camera
  project(p) { a.copy(p).applyMatrix4(this.cam.matrixWorldInverse); const z = a.z; a.applyMatrix4(this.cam.projectionMatrix); return { x: a.x * 0.5 + 0.5, y: 0.5 - a.y * 0.5, behind: z > -0.05, d: -z }; }
}
