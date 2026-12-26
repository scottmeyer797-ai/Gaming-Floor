// The move viewer's 3D side: the real arena, the real fight rules and the real fighters, playing one move over and over.
import * as THREE from 'three';
import { Stage } from '../src/engine/stage.js'; import { Arena } from '../src/world/arena.js'; import { Effects, Trail } from '../src/world/fx.js'; import { Match } from '../src/play/match.js'; import { Duel } from '../src/game/duel.js'; import { ROSTER } from '../src/play/roster.js'; import { Actor } from '../src/char/actor.js'; import { Mocap } from '../src/char/mocap.js'; import { ASSETS } from '../src/assets/index.js';

// run: [seconds, what the player does]. gap: half the starting distance. az, d, y: where the camera starts. solo: keep the camera on the fighter.
const go = (o, t = 0) => [t, f => Object.assign(f.input, o)], tap = (name, t = 0.45, aim) => [t, f => { if (aim) f.input.aim = aim; f.press(name); }];
const cut = (c, aim, o = {}) => ({ run: [tap('strike', 0.45, aim)], cut: c, gap: 1.0, dur: 1.75, az: 62, d: 4.3, ...o }), stop = { mx: 0, mz: 0, sprint: false };
const COMBO = { run: [tap('strike', 0.45, 'left'), tap('strike', 0.92, 'right'), tap('strike', 1.40, 'left')], gap: 1.0, dur: 3.1, az: 62, d: 4.6 };
const SCENES = {
  diag: cut('diag', 'left'), flat: cut('flat', 'right', { az: 48 }), rise: cut('rise', 'left'), over: cut('over', 'head', { az: 75 }), sweep: cut('sweep', 'lthigh'), thrust: cut('thrust', 'heart', { az: 75, dur: 1.9 }), spin: cut('spin', 'left', { dur: 1.8 }),
  leap: { run: [go({ mz: 1, sprint: true }, 0.25), tap('strike', 0.95, 'head'), go(stop, 1.0)], gap: 3.3, dur: 2.5, az: 80, d: 5.6 },
  combo: COMBO,
  idle: { run: [], gap: 1.5, dur: 6, az: 40, d: 3.9, solo: 1 }, walk: { run: [go({ mz: 1 }, 0.4), go(stop, 1.7), go({ mz: -1 }, 2.2), go(stop, 3.6)], gap: 3.4, dur: 4.3, az: 78, d: 4.8, solo: 1 }, circle: { run: [go({ mx: 1 }, 0.3), go({ mx: -1 }, 2.0), go(stop, 3.7)], gap: 1.6, dur: 4.3, az: 30, d: 5.6 },
  sprint: { run: [go({ mz: 1, sprint: true }, 0.4), go(stop, 2.0)], gap: 7.6, dur: 2.9, az: 82, d: 5.0, solo: 1 },
  side: { run: [go({ mx: 1 }, 0.4), tap('dodge', 0.4), go(stop, 0.45), go({ mx: -1 }, 1.4), tap('dodge', 1.4), go(stop, 1.45)], gap: 1.6, dur: 2.4, az: 22, d: 5.6 }, back: { run: [go({ mz: -1 }, 0.4), tap('dodge', 0.4), go(stop, 0.45)], gap: 1.2, dur: 1.7, az: 78, d: 5.0, solo: 1 },
  slide: { run: [go({ mz: 1 }, 0.4), tap('dodge', 0.4), go(stop, 0.45)], gap: 1.5, dur: 2.0, az: 82, d: 5.0, solo: 1 }, roll: { run: [go({ mz: 1, sprint: true }, 0.4), tap('dodge', 0.4), go(stop, 0.45)], gap: 3.0, dur: 1.9, az: 82, d: 4.8, solo: 1 },
  guard: { run: [go({ guard: true, aim: 'heart' }, 0.4), go({ aim: 'head' }, 0.95), go({ aim: 'left' }, 1.5), go({ aim: 'right' }, 2.05), go({ aim: 'lthigh' }, 2.6), go({ guard: false }, 3.3)], gap: 1.5, dur: 4.0, az: 34, d: 4.1, solo: 1 },
  kick: { run: [tap('kick', 0.45)], gap: 0.72, dur: 1.7, az: 78, d: 4.4 }, disarm: { run: [tap('disarm', 0.45)], gap: 1.0, dur: 1.9, az: 62, d: 4.3 },
  ...Object.fromEntries(['steel', 'light', 'fire', 'water', 'wind', 'earth', 'lightning', 'dark'].map(e => ['trail-' + e, { ...COMBO, element: e }])),
  hurt: { foe: [tap('strike', 0.3, 'left'), tap('strike', 1.5, 'head')], run: [], gap: 1.0, dur: 3.0, az: 62, d: 4.3 },
  fall: { foe: [tap('strike', 0.3, 'heart')], run: [], gap: 1.0, dur: 4.2, az: 70, d: 5.2, mortal: 1 },
};
const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), silent = new Proxy({}, { get: () => () => 0 }), WEAPON = { ren: 'long', sylwen: 'thin', borin: 'great', garrok: 'great' };

export class Viewer {
  async start(canvas, box, o = {}) {
    this.box = box; const s = this.stage = new Stage(canvas, { w: box.clientWidth, h: box.clientHeight, ...o }); this.arena = new Arena(s.scene, s); await this.arena.ready; this.fx = new Effects(s.scene, this.arena); this.fx.gore = false; s.fx.uVignette.value = 0.22;
    this.eye = { shake() {}, kick: 0, project: p => { const q = p.clone().project(s.camera); return { x: q.x * 0.5 + 0.5, y: 0.5 - q.y * 0.5, behind: false }; } }; this.g = { stage: s, arena: this.arena, fx: this.fx, sound: silent, eye: this.eye, hud: null, calm: true };
    this.speed = 1; this.who = 'ren'; this.spin = { az: 0, up: 0, zoom: 1 }; this.at = new THREE.Vector3(0, 1, 0); this.real = 0; new ResizeObserver(() => s.resize(box.clientWidth, box.clientHeight)).observe(box);
    let drag = null; canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); }); canvas.addEventListener('pointermove', e => { if (!drag) return; this.spin.az -= (e.clientX - drag[0]) * 0.009; this.spin.up = Math.max(-0.35, Math.min(1.2, this.spin.up + (e.clientY - drag[1]) * 0.006)); drag = [e.clientX, e.clientY]; }); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag = null; });
    canvas.addEventListener('wheel', e => { if (!e.ctrlKey && !e.shiftKey) return; e.preventDefault(); this.spin.zoom = Math.max(0.6, Math.min(1.7, this.spin.zoom * (1 + e.deltaY * 0.001))); }, { passive: false });
  }
  // Versions to compare. show: 'ours', 'mixamo' (recorded), 'anime' (src/char/anime.js) or 'both' (every version there is, side by side; the opponent is hidden and nothing sparks)
  recorded(data) { this.mocap = new Mocap(data); }
  compare(show) { this.show = show; this.again(true); }
  play(id, keep) { this.id = id; this.S = SCENES[id]; if (!keep) this.spin = { az: 0, up: 0, zoom: 1 }; this.again(true); }
  cast(who) { this.who = who; this.again(true); }
  again(fresh) {
    const S = this.S; if (!S) return; this.match?.dispose(); this.ghost?.dispose(); this.twin?.dispose(); this.ghost = this.twin = null; this.fx.clear();
    const anime = this.show && !this.id.startsWith('trail-'), rec = this.mocap?.has(this.id), both = this.show === 'mixamo' && rec || this.show === 'both' && (rec || anime) ? this.show : null, still = { trails: [this.fx.trails[0], { pts: [], push() {}, dress() {}, mesh: {} }] }; this.g.fx = both ? new Proxy(still, { get: (t, k) => t[k] || (() => {}) }) : this.fx;
    this.match = new Match(this.g, { who: this.who, weapon: WEAPON[this.who], element: S.element }, { who: this.who === 'ren' ? 'alden' : 'ren', weapon: 'long' }, { quiet: true, gap: S.gap, immortal: S.mortal ? 1 : 'both' });
    const d = this.match.duel; if (S.mortal) d.f[0].armor.heart = 0; d.random = () => 0.999; if (S.cut) { const pick = d.chooseCut; d.chooseCut = (f, ...r) => f.id === 0 ? S.cut : pick.call(d, f, ...r); } this.clock = 0; this.long = S.dur; this.both = both; this.late = 0; this.lane = 0;
    if (this.show === 'anime' && anime) this.match.actors[0].style = 'anime';
    if (both) { const [, B] = this.match.actors; B.model.group.visible = B.sword.group.visible = false; }
    if (both && rec) {
      const f = this.match.f[0], T = this.fx.trails[1], c = this.mocap.clips[this.id], a = c.lane || c.deep ? 0 : S.az * Math.PI / 180, k = both === 'both' ? (c.deep ? 3 : c.lane ? 2.2 : 2.3) : 0; this.ghost = new Actor(ASSETS[this.who], new Duel({ weapon: WEAPON[this.who], race: ROSTER[this.who].race }, {}, { gap: 3, seed: 1 }).f[0], this.stage.scene);
      this.at0 = { x: f.x + Math.cos(a) * k, z: f.z - Math.sin(a) * k, yaw: f.yaw }; this.lane = both === 'both' && c.lane; if (c.lead) this.late = c.lead; if (both === 'mixamo') this.match.actors[0].model.group.visible = this.match.actors[0].sword.group.visible = false;
      T.dress(null, ROSTER[this.who].trail); if (!c.loop) this.long = Math.max(S.dur + (c.lead || 0), (c.start || 0) + c.n / c.fps + 0.35);
    }
    if (both === 'both' && anime) {                          // a second body for the same fighter, standing further along
      const f = this.match.f[0], c = rec && this.mocap.clips[this.id], a = c && (c.lane || c.deep) ? 0 : S.az * Math.PI / 180, k = c ? c.deep ? 6 : c.lane ? 4.4 : 4.6 : 2.3, X = Math.cos(a) * k, Z = -Math.sin(a) * k, foe = this.match.actors[1];
      const t = this.twin = new Actor(ASSETS[this.who], Object.create(f, { x: { get: () => f.x + X }, z: { get: () => f.z + Z } }), this.stage.scene); t.style = 'anime'; t.foe = { rig: { spot: (n, o) => { foe.rig.spot(n, o); o.x += X; o.z += Z; return o; } } }; t.tip = null; (this.fx.trails[2] ||= new Trail(this.stage.scene)).dress(null, ROSTER[this.who].trail);
    }
    this.left = [...S.run.map(([t, f]) => [t + this.late, f, 0]), ...(S.foe || []).map(([t, f]) => [t + this.late, f, 1])].sort((a, b) => a[0] - b[0]); if (fresh) this.cutTo = true;
  }
  frame(real) {
    const S = this.S, m = this.match; if (!m) return; this.stage.watch(real * 1000); const dt = Math.min(real, 0.05) * this.speed, slow = m.slowLeft > 0 ? m.slow : 1; this.real += real;
    if (m.hold <= 0) this.clock += dt * slow; while (this.left.length && this.left[0][0] <= this.clock) { const [, f, i] = this.left.shift(); f(m.f[i]); }
    m.update(dt); if (this.both) for (const a of m.actors) if (a !== m.actors[0] || this.both === 'mixamo') a.sword.group.visible = a.model.group.visible = false; if (this.ghost) this.replay(m.dt); if (this.twin) { this.twin.update(m.dt, this.twin.foe); if (/strike|disarm/.test(this.twin.f.act.name)) this.ribbon(this.twin, 2, m.dt); else this.twin.tip = null; }
    this.arena.update(real, this.real); this.fx.update(m.dt ?? dt); this.camera(real); m.grade(real, this.stage); this.stage.fx.uSpeed.value = this.stage.fx.uZoom.value = this.stage.fx.uImpact.value = 0; this.stage.fx.uSat.value = 1; this.stage.render(); if (this.clock > this.long) this.again();
  }
  replay(dt) {
    const c = this.mocap.clips[this.id], g = this.ghost, f = this.match.f[0], end = (c.n - 1) / c.fps; let t = Math.max(0, this.clock - (c.start || 0)); if (c.loop) t %= end; g.sword.group.visible = g.model.group.visible = true;
    g.replay(this.mocap, this.id, t, dt, c.loop ? { ...this.at0, x: this.at0.x + f.x - this.x0(f).x, z: this.at0.z + f.z - this.x0(f).z, stay: true } : this.at0);
    if (c.blade !== false) this.ribbon(g, 1, dt);
  }
  ribbon(a, i, dt) { if (!(dt > 0)) return; a.bladeEnds(p0, p1); const v = a.tip ? a.tip.distanceTo(p1) / dt : 0; (a.tip ||= new THREE.Vector3()).copy(p1); if (v > 7.5 && a.f.armed) this.fx.trails[i].push(p0, p1); }
  x0(f) { return this.home?.f === f ? this.home : (this.home = { f, x: f.x, z: f.z }); }
  camera(real) {
    const S = this.S, [f, e] = this.match.f, c = this.stage.camera, all = this.both === 'both', on = this.both ? [all && f, this.ghost?.rig.pos[0], this.twin?.f].filter(Boolean) : S.solo ? [f] : [f, e], x = on.reduce((s, p) => s + p.x, 0) / on.length, z = on.reduce((s, p) => s + p.z, 0) / on.length, span = Math.max(...on.map(p => Math.hypot(p.x - f.x, p.z - f.z))), k = this.cutTo ? 1 : 1 - Math.exp(-9 * real); this.at.x += (x - this.at.x) * k; this.at.z += (z - this.at.z) * k; this.cutTo = false;
    const wide = Math.max(1, (all ? on.length > 2 ? 1.62 : 1.5 : 1.15) / c.aspect), d = (all ? Math.max(this.lane ? 5.8 : 6.4, S.d, span + 2.9) : S.d) * this.spin.zoom * wide, az = (this.lane ? 16 : S.az) * Math.PI / 180 + this.spin.az, up = 0.10 + this.spin.up; c.fov = 34; c.near = 0.08; c.updateProjectionMatrix(); c.up.set(0, 1, 0); c.position.set(this.at.x + Math.sin(az) * Math.cos(up) * d, 0.95 + Math.sin(up) * d, this.at.z + Math.cos(az) * Math.cos(up) * d); c.position.y = Math.max(0.12, c.position.y); c.lookAt(this.at.x, 0.92, this.at.z); c.updateMatrixWorld();
  }
}
window.MoveViewer = Viewer;
