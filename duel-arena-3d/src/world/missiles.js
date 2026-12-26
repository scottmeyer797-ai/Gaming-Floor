// Things in flight: arrows and thrown knives that stick where they land, and balls of magic.
import * as THREE from 'three';
import { Prop } from '../char/arms.js'; import { Effects, KIND, Trail } from './fx.js'; import { ELEMENT } from './elements.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), UP = V(0, 1, 0), HEX = c => new THREE.Color(c);
export class Missiles {
  constructor(scene, fx) { this.scene = scene; this.fx = fx; this.list = []; this.stuck = []; this.spare = []; }
  ribbon(id, colours) { const t = this.spare.pop() || new Trail(this.scene); t.pts = []; t.run = 0; t.dress(id, colours); return t; }
  // o: kind 'arrow' | 'knife' | 'bolt', from, to, speed, look, size, element, drop (how strongly it arcs), wait, onhit(point, direction, missile)
  send(o) {
    const m = { ...o, x: o.from.clone(), t: -(o.wait || 0), dir: V().subVectors(o.to, o.from), spin: 0 }, far = m.dir.length(); m.dir.normalize(); m.span = far / o.speed; m.arc = (o.drop || 0) * far;
    if (o.kind !== 'bolt') { m.prop = o.prop || new Prop(o.kind, o.look); this.stuck = this.stuck.filter(s => s.prop !== m.prop); m.prop.group.visible = false; if (!o.prop) this.scene.add(m.prop.group); } m.ribbon = this.ribbon(o.element, o.colours || ['#ffffff', '#cfe6ff']); if (o.kind !== 'bolt' && !o.element) m.ribbon.life = 0.10; this.list.push(m); return m;
  }
  where(m, t, out) { const k = Math.min(1, t / m.span); return out.lerpVectors(m.from, m.to, k).addScaledVector(UP, 4 * m.arc * k * (1 - k)).addScaledVector(m.curve || UP, m.curve ? 4 * k * (1 - k) : 0); }
  update(dt) {
    const fx = this.fx, a = V(), b = V(), side = V();
    for (const m of [...this.list]) {
      const was = m.t; m.t += dt; if (m.t < 0) continue; if (m.follow) m.to.copy(m.follow()); a.copy(m.x); this.where(m, m.t, m.x); if (was > 0 || m.t > dt) { b.subVectors(m.x, a); if (b.lengthSq() > 1e-8) m.dir.copy(b).normalize(); } side.crossVectors(m.dir, UP).normalize(); if (side.lengthSq() < 0.1) side.set(1, 0, 0);
      if (m.prop) {
        const g = m.prop.group; g.visible = true; g.position.copy(m.x); g.scale.setScalar(m.size || 1); if (m.kind === 'knife') { m.spin += dt * (m.whirl || 26); g.quaternion.setFromUnitVectors(UP, m.dir).premultiply(new THREE.Quaternion().setFromAxisAngle(side, -m.spin)); } else g.quaternion.setFromUnitVectors(UP, m.dir);
        const w = m.element ? 0.075 : 0.012; b.copy(m.x).addScaledVector(m.dir, m.kind === 'arrow' ? 0.35 : 0); m.ribbon.push(b.clone().addScaledVector(UP, -w), b.clone().addScaledVector(UP, w)); if (m.element && dt > 0) fx.shed(m.element, b, b.clone().addScaledVector(m.dir, 0.4), m.dir.clone().multiplyScalar(4));
      } else this.ball(m, dt, side);
      if (m.t >= m.span && !m.waits) this.land(m);
    }
    for (const m of [...this.list, ...this.stuck, ...(this.fading || [])]) if (m.ribbon) m.ribbon.update(dt); if (this.fading) this.fading = this.fading.filter(m => { if (m.ribbon.pts.length) return true; m.ribbon.mesh.visible = false; this.spare.push(m.ribbon); return false; });
    for (const s of this.stuck) if (s.on) { const i = s.on.rig.b(s.bone); s.prop.group.position.copy(s.at).applyQuaternion(s.on.rig.rot[i]).add(s.on.rig.pos[i]); s.prop.group.quaternion.copy(s.on.rig.rot[i]).multiply(s.q); }
  }
  ball(m, dt, side) {
    const fx = this.fx, E = ELEMENT[m.element], s = m.size || 0.2; if (!(dt > 0)) return; m.spin += dt * 9; const q = side.clone().applyAxisAngle(m.dir, m.spin).multiplyScalar(s * 0.62); m.ribbon.push(m.x.clone().addScaledVector(q, 0.15), m.x.clone().add(q));
    orb(fx, m.x, m.element, s); for (let i = 0; i < 2; i++) fx.shed(m.element, m.x, m.x.clone().addScaledVector(m.dir, -s), m.dir.clone().multiplyScalar(3)); if (m.element === 'wind') return; fx.put(KIND.mote, m.x.clone().add(V(rnd(-s, s), rnd(-s, s), rnd(-s, s)).multiplyScalar(0.6)), { v: m.dir.clone().multiplyScalar(-1.5), size: rnd(0.02, 0.05) * (s / 0.2), life: rnd(0.15, 0.35), c: E.c[1] });
  }
  land(m) {
    this.list.splice(this.list.indexOf(m), 1); (this.fading ||= []).push(m); const hit = m.onhit?.(m.x, m.dir, m); if (!m.prop) return;
    if (hit && hit.on) { const r = hit.on.rig, i = r.b(hit.bone), inv = r.rot[i].clone().invert(); const g = m.prop.group; if (m.kind === 'knife') g.quaternion.setFromUnitVectors(UP, m.dir); const deep = m.kind === 'arrow' ? 0.60 : 0.20; g.position.copy(m.x).addScaledVector(m.dir, -deep); this.stuck.push({ prop: m.prop, on: hit.on, bone: hit.bone, at: g.position.clone().sub(r.pos[i]).applyQuaternion(inv), q: inv.clone().multiply(g.quaternion) }); }
    else if (hit === 'gone') { if (m.pooled) m.prop.group.visible = false; else m.prop.dispose(); } else { const g = m.prop.group; if (m.kind === 'knife') g.quaternion.setFromUnitVectors(UP, m.dir); g.position.copy(m.x).addScaledVector(m.dir, m.kind === 'arrow' ? -0.62 : -0.2); this.stuck.push({ prop: m.prop }); }
  }
  clear() { for (const m of [...this.list, ...this.stuck]) if (!m.prop?.kept) m.prop?.dispose(); for (const m of [...this.list, ...(this.fading || [])]) { m.ribbon.pts = []; m.ribbon.mesh.visible = false; this.spare.push(m.ribbon); } this.list = []; this.stuck = []; this.fading = []; }
}
// something drawn for this one picture only. age: 0..1, how far along its life it looks
export const now = (fx, ...a) => fx.now(...a), orb = (fx, ...a) => fx.orb(...a);
Effects.prototype.now = function (...a) { return draw(this, ...a); };          // as methods of the effects, so that replays remember them
Effects.prototype.orb = function (...a) { ball(this, ...a); };
function draw(fx, kind, x, o, age = 0) { const p = fx.put(kind, x, { life: 9, ...o }); p.age = age * 9; p.once = 1; return p; }
// a ball of magic. s: size in metres
function ball(fx, x, element, s) {
  const E = ELEMENT[element]; if (!E || s < 0.01) return; const dark = element === 'dark'; draw(fx, KIND.orb, x, { size: s * 2.1, c: dark ? '#3a1060' : E.c[2] }); draw(fx, KIND.orb, x, { size: s * 1.65, c: E.c[1] }); if (dark) draw(fx, KIND.mote, x, { size: s * 0.8, c: '#12041e' });
  if (element === 'lightning' && Math.random() < 0.7) for (let i = 0; i < 3; i++) fx.put(KIND.spark, x.clone().add(V(rnd(-s, s), rnd(-s, s), rnd(-s, s))), { v: V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(4), size: 0.014, stretch: 0.06, life: rnd(0.04, 0.10), c: '#dff1ff' });
}
