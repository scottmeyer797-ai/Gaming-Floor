// The same viewer for the bow, knives, staff, and sword and shield: moves come from src/char/classes.js instead of the duel rules.
import { Booth, Viewer, ROSTER } from './scene.js'; import { Act, MOVES } from '../src/play/act.js';
export class ActBooth extends Booth {
  begin(id, who) {
    const v = this.v; this.end(); this.fx.clear(); this.id = id; this.S = MOVES[id]; const A = this.act = new Act(this.group, this.fx, id, this.kind, who, v.element); this.clock = 0; this.long = A.length; this.d = 0; this.az = null; this.cut = true; this.match = { get f() { return A.f; }, grade() {}, dispose() {} }; if (A.M.d) this.S = { ...this.S, d: A.M.d };
    if (this.kind === 'mixamo') { const c = v.mocap.clips[id], S = c.set || {}, lead = c.start || 0; this.rec = c; A.script(S.ev, S.foe, c.loop ? 6 : lead + c.n / c.fps + 0.3); A.hero.f.running = false; const f = A.hero.home; if (S.back) f.z -= S.back; this.long = A.length; }
  }
  // stays near the fighter, and goes with the arrow or the spell to see it land
  camera(real) {
    if (this.S.solo || this.act.gap < 2.6) { super.camera(real); return; }
    const A = this.act, v = this.v, c = v.stage.camera, [f, e] = A.f, away = !A.M.foe && (A.missiles.list.some(m => m.t > 0) || (A.foe && A.foe.def && A.foe.t < 1.1)), k = this.cut ? 1 : 1 - Math.exp(-13 * real); this.w ??= 0.3; this.w += ((away ? 0.47 : 0.26) - this.w) * (this.cut ? 1 : 1 - Math.exp(-9 * real)); if (this.cut) this.w = 0.26;
    const x = f.x + (e.x - f.x) * this.w, z = f.z + (e.z - f.z) * this.w; this.at.x += (x - this.at.x) * k; this.at.z += (z - this.at.z) * k; const gap = Math.hypot(f.x - e.x, f.z - e.z), az = this.S.az * Math.PI / 180 + v.spin.az, up = 0.10 + v.spin.up, half = 2 * Math.tan(17 * Math.PI / 180), need = (gap * Math.abs(Math.sin(az)) * 0.72 + 1.5) / (half * c.aspect), far = Math.min(10, Math.max(this.S.d, need)) * v.spin.zoom; this.cut = false;
    let d = far; const dx = Math.sin(az), dz = Math.cos(az); while (d > 4 && Math.hypot(this.at.x + dx * d, this.at.z + dz * d) > 8.2) d -= 0.1; c.fov = 2 * Math.atan(half / 2 * far / d) * 180 / Math.PI; c.near = 0.08; c.updateProjectionMatrix(); c.up.set(0, 1, 0); const tall = this.S.tall || A.M.tall ? 0.35 : 0; c.position.set(this.at.x + dx * Math.cos(up) * d, Math.max(0.12, 0.95 + Math.sin(up) * d), this.at.z + dz * Math.cos(up) * d); c.lookAt(this.at.x, 1.0 + tall, this.at.z); c.updateMatrixWorld();
  }
  end() { this.act?.dispose(); this.act = null; this.match = null; }
  step(dt) {
    const c = this.rec; this.act.step(dt, this.kind !== 'mixamo' ? null : (t, d) => { const H = this.act.hero, S = c.set || {}, end = (c.n - 1) / c.fps; let u = Math.max(0, t - (c.start || 0)); if (c.loop) u %= end; H.replay(this.v.mocap, this.id, u, d, { ...H.home, yaw: H.home.yaw, stay: c.loop }, S); });
    this.clock = this.act.clock;
  }
}
export class ArmsViewer extends Viewer { constructor() { super(); this.Booth = ActBooth; this.scenes = MOVES; this.element = 'fire'; } charge(e) { this.element = e; this.again(); } }
window.MoveViewer = ArmsViewer; window.MOVES = MOVES;
