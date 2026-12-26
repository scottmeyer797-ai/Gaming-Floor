// Arrows, thrown knives and spells of a real fight. The rules decide when each one arrives and what it does; this shows it on the way.
import * as THREE from 'three';
import { Missiles, now, orb } from '../world/missiles.js'; import { KIND } from '../world/fx.js'; import { ELEMENT } from '../world/elements.js'; import { ROSTER } from './roster.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a), { min, sin, cos } = Math;
// The magic each fighter uses with the staff. Placeholders of mine, after their colours and titles.
const MAGIC = { ren: 'water', sylwen: 'wind', borin: 'earth', garrok: 'earth', alden: 'light', herald: 'dark', crimson: 'fire', brawler: 'lightning', courier: 'lightning', winter: 'water', saint: 'light', umbra: 'dark', nocturne: 'dark', drift: 'wind', gale: 'lightning', warden: 'fire', marshal: 'water' };
export const magicOf = who => ROSTER[who]?.element ?? MAGIC[who] ?? 'fire';

export class Shots {
  constructor(match) { this.match = match; this.g = match.g; this.fx = match.g.fx; this.m = new Missiles(match.g.stage.scene, this.fx); this.loops = []; this.fly = {}; this.next = [0, 0]; }
  dispose() { this.m.clear(); for (const t of this.m.spare) { this.g.stage.scene.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh.material.dispose(); } }
  face(x) { return V(sin(x.f.yaw), 0, cos(x.f.yaw)); }
  who(x) { return this.match.cfg[x.f.id].who; }
  prop(x) { const i = x.f.id, p = x.shots[this.next[i]++ % x.shots.length]; return p; }
  update(dt) {
    if (dt > 0) { const L = this.loops; this.loops = []; this.loops.unshift(...L.filter(f => f(dt) !== false)); } this.m.update(dt);
    for (const x of this.match.actors) { const a = x.f.act; if (a.name !== 'strike' || !a.far || a.landed) continue; if (!a.sung2 && a.t > a.wind * (x.cls === 'bow' ? 0.25 : 0.1)) { a.sung2 = true; const s = this.g.sound; if (x.cls === 'bow') s.play('bowdraw', { v: 0.5, rate: 0.62 / Math.max(0.3, a.wind), pan: this.match.pan(x.f) }); else if (x.cls === 'staff') s.play('cast', { v: 0.55, rate: a.big ? 0.8 : 1.1, pan: this.match.pan(x.f) }); }
      if (dt > 0 && a.big && x.cls === 'bow' && a.t > a.wind * 0.3) { const A = x.arrow.group, p = V(0, 0.74, 0).multiplyScalar(A.scale.x).applyQuaternion(A.quaternion).add(A.position); orb(this.fx, p, x.el, 0.10 * min(1, a.t / a.wind)); }
      if (dt > 0 && x.cls === 'staff' && a.cut === 'shot' && a.t > a.wind * 0.5) now(this.fx, KIND.rune, x.tip().addScaledVector(this.face(x), 0.22), { v: this.face(x).multiplyScalar(1e-3), size: 0.6, c: ELEMENT[x.el].c[1] }, 0.17 * min(1, (a.t / a.wind - 0.5) * 5)); }
  }
  loose(e, by, other) {
    const { fx, g } = this, cut = e.cut, from = by.muzzle(cut), dir = this.face(by), spot = V(), aim = () => { if (other.f.act.name !== 'dodge') other.rig.spot(e.spot, spot); return spot; }, el = e.kind === 'bolt' || e.big ? by.el : null, pan = this.match.pan(by.f); other.rig.spot(e.spot, spot);
    by.hitBlade(e.big ? 0.9 : 0.45); const o = { kind: e.kind === 'bolt' ? 'bolt' : e.kind, look: this.who(by), size: by.size, from, to: spot.clone(), follow: () => aim(), speed: Math.max(1, from.distanceTo(spot) / e.time), element: el, colours: ROSTER[this.who(by)].trail, waits: true, onhit: () => 'gone' };
    if (e.kind === 'bolt') {
      g.sound.play('spell-' + by.el, { v: e.big ? 0.95 : 0.6, rate: e.big ? 0.9 : 1.15, pan }); fx.star(from, e.big ? 1.3 : 0.6, ELEMENT[by.el].c[1], 0.14); fx.burst(by.el, from, dir); o.size = e.big ? 0.36 : cut === 'quick' || cut === 'moving' ? 0.13 : 0.19;
      if (cut === 'slam') { this.crawl(e, by, other); this.fly[e.id] = { slam: true, by, big: e.big }; return; }
    } else {
      o.prop = this.prop(by); o.pooled = true; o.drop = 0.004; g.sound.play(e.kind === 'arrow' ? 'bowshot' : 'throw', { v: 0.75, pan }); g.sound.play('arrowfly', { v: 0.35, wait: e.time * 0.3, pan });
      for (let i = 0; i < 5; i++) fx.sparks(from, dir, 1, { c: '#ffffff', spread: 0.6, push: 0.5 }); if (e.big) { fx.ring(by.f.x, by.f.z, 2.8, ELEMENT[by.el].c[1]); fx.dust(by.f.x, by.f.z, 10, { size: 1.1 }); this.match.freeze(0.04); }
    }
    const m = this.m.send(o); m.span = e.time; this.fly[e.id] = { m, by, big: e.big, el };
  }
  crawl(e, by, other) { const a = V(by.f.x, 0, by.f.z).addScaledVector(this.face(by), 0.6); let t = 0; this.fx.ring(by.f.x, by.f.z, 3, ELEMENT[by.el].c[1]); this.fx.dust(by.f.x, by.f.z, 12); this.loops.push(dt => { t += dt; const x = a.clone().lerp(V(other.f.x, 0, other.f.z), min(1, t / e.time)); x.y = 0.06; this.fx.burst(by.el, x, UP); this.fx.dust(x.x, x.z, 1, { size: 0.8 }); return t < e.time; }); }
  pillar(x, el, big) { const E = ELEMENT[el], H = big ? 3.4 : 2.5, R = big ? 0.75 : 0.5; let t = 0; this.fx.ring(x.x, x.z, big ? 3.6 : 2.6, E.c[1]); this.fx.dust(x.x, x.z, 10, { size: 1.3 }); this.loops.push(dt => { t += dt; const k = min(1, t / 0.2); for (let i = 0; i < 4; i++) { const p = V(x.x + rnd(-R, R), rnd(0, k * H), x.z + rnd(-R, R)); orb(this.fx, p, el, rnd(0.10, 0.24) * (1 - t / 0.55)); this.fx.shed(el, p, p, V(0, 7, 0)); } return t < 0.45; }); }
  bloom(x, el, s) { const E = ELEMENT[el]; let t = 0; this.fx.ring(x.x, x.z, 2.4 + s * 5, E.c[1]); this.fx.dust(x.x, x.z, 8); this.loops.push(dt => { t += dt; for (let i = 0; i < 3; i++) orb(this.fx, x.clone().add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(s * (1 + t * 6))), el, s * 0.8 * Math.max(0.05, 1 - t / 0.22)); return t < 0.2; }); }
  // returns true when the event has been shown completely
  event(e, by, other, at) {
    if (e.type === 'loose') { this.loose(e, by, other); return true; } if (!e.shot) return false; const s = this.fly[e.shot]; if (!s) return e.type === 'block'; const { fx, g } = this, m = s.m, target = s.by === by ? other : by;
    if (s.done) return false; if (['evade', 'block', 'hit', 'plate'].includes(e.type)) s.done = true; else return false;
    if (s.slam) { this.pillar(V(target.f.x, 0, target.f.z), s.by.el, s.big); if (e.type === 'block') { this.guardPoint(target, at); fx.star(at, 0.9, ELEMENT[s.by.el].c[1]); fx.sparks(at, UP, 16); g.sound.play('shieldblock', { v: 0.6 }); this.word(e, target, at); return true; } return false; }
    const L = this.m, i = L.list.indexOf(m); if (i < 0) return false; const el = s.by.el, d = m.dir.clone(), end = (x, hit) => { m.x.copy(x); m.onhit = () => hit; L.land(m); };
    if (e.type === 'evade') {                                  // flies on past them
      const x = m.x.clone(), far = m.kind === 'bolt' ? x.clone().addScaledVector(d, 6) : x.clone().addScaledVector(d.setY(0).normalize(), 5.5).setY(0.04), r = Math.hypot(far.x, far.z); if (r > 11) { far.x *= 11 / r; far.z *= 11 / r; } m.from.copy(x); m.follow = null; m.to.copy(far); m.t = 0; m.arc = 0; m.span = x.distanceTo(far) / 26; m.waits = false; m.onhit = (p, q) => { if (m.kind === 'bolt') this.bloom(p, el, 0.15); else fx.dust(p.x, p.z, 4); }; return false;
    }
    if (e.type === 'block') {
      this.guardPoint(target, at); const back = d.clone().negate(); target.hitBlade(s.big ? 1.3 : 0.7);
      if (m.kind === 'bolt') { end(at, 'gone'); fx.burst(el, at, back); this.bloom(at, el, s.big ? 0.3 : 0.14); g.sound.play(target.cls ? 'shieldblock' : 'clang', { v: 0.7 }); }
      else if (target.cls === 'shield') { const G = target.off.group; end(at, { on: { rig: { b: () => 0, rot: [G.quaternion], pos: [G.position] } }, bone: 0 }); g.sound.play('shieldblock', { v: 0.75 }); }
      else { end(at, 'gone'); fx.shards(at, UP, 6, '#c9a57a'); g.sound.play('clang', { v: 0.55, rate: 1.25 }); }
      fx.star(at, e.clean ? 1.3 : 0.7, e.clean ? '#8fd0ff' : '#ffd257'); fx.sparks(at, back, e.clean ? 26 : 14); this.match.freeze(e.clean ? 0.07 : 0.035); g.eye.shake(s.big ? 0.4 : 0.2); this.word(e, target, at); return true;
    }
    target.rig.spot(e.spot, at); const bone = { head: 'head', lthigh: 'thighL', rthigh: 'thighR' }[e.spot] || 'chest'; end(at.clone(), m.kind === 'bolt' ? 'gone' : { on: target, bone }); if (m.kind === 'bolt') { fx.burst(el, at, d); this.bloom(at, el, s.big ? 0.36 : 0.15); } else if (s.big) { fx.burst(el, at, d); this.bloom(at, el, 0.22); } return false;
  }
  word(e, target, at) { if (e.clean && !this.match.quiet) this.g.hud?.word?.('見切り', target.cls ? 'PERFECT BLOCK' : 'CUT OUT OF THE AIR', at, target.f.id === this.match.view ? '#9fdcff' : '#ff9a8a', 0.95); }
  guardPoint(x, out) { const b = V(); x.bladeEnds(out, b); return out.lerp(b, 0.5); }
}
