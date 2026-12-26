// The move viewer's 3D side: the real arena, the real fight rules and the real fighters, playing one move over and over.
import * as THREE from 'three';
import { Stage } from '../src/engine/stage.js'; import { Arena } from '../src/world/arena.js'; import { Effects } from '../src/world/fx.js'; import { Match } from '../src/play/match.js'; import { Duel } from '../src/game/duel.js'; import { ROSTER } from '../src/play/roster.js'; import { Actor } from '../src/char/actor.js'; import { Mocap } from '../src/char/mocap.js'; import { ASSETS } from '../src/assets/index.js';

// run: [seconds, what the player does]. gap: half the starting distance. az, d, y: where the camera starts. solo: keep the camera on the fighter.
const go = (o, t = 0) => [t, f => Object.assign(f.input, o)], tap = (name, t = 0.45, aim) => [t, f => { if (aim) f.input.aim = aim; f.press(name); }];
const cut = (c, aim, o = {}) => ({ run: [tap('strike', 0.45, aim)], cut: c, gap: 1.0, dur: 1.75, az: 62, d: 4.3, ...o }), stop = { mx: 0, mz: 0, sprint: false };
const COMBO = { run: [tap('strike', 0.45, 'left'), tap('strike', 0.92, 'right'), tap('strike', 1.40, 'left')], gap: 1.0, dur: 3.1, az: 62, d: 4.6 };
// the anime style crosses much more ground, so it starts from further away
const FAR = { diag: { gap: 1.95 }, flat: { gap: 2.2 }, rise: { gap: 2.05 }, over: { gap: 1.45 }, sweep: { gap: 1.95 }, thrust: { gap: 2.45, dur: 2.3 }, spin: { gap: 2.05 }, leap: { gap: 3.9, dur: 2.9 }, back: { gap: 1.2, dur: 2.0 }, hurt: { dur: 3.4 },
  combo: { gap: 1.0, dur: 3.3, run: [tap('strike', 0.45, 'left'), ...Array.from({ length: 9 }, (_, i) => tap('strike', 0.95 + i * 0.1, i > 2 && i < 6 ? 'left' : 'right'))] } };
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
const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), silent = new Proxy({}, { get: () => () => 0 }), WEAPON = { ren: 'long', sylwen: 'thin', borin: 'great', garrok: 'great' }, GAP = 6, INSIDE = 8.2;

// One version of the move, in its own window, with its own fight and its own camera. All windows share the arena and start together.
export class Booth {
  constructor(v, kind) { this.v = v; this.kind = kind; this.group = new THREE.Group(); v.stage.scene.add(this.group); this.fx = new Effects(this.group, v.arena); this.fx.gore = false; this.at = new THREE.Vector3(0, 1, 0); }
  begin(id, who) {
    const v = this.v, base = SCENES[id], anime = this.kind === 'anime', S = this.S = anime ? { ...base, ...FAR[id] } : base, rec = this.kind === 'mixamo'; this.id = id; this.end(); this.fx.clear();
    const mute = { pts: [], push() {}, dress() {}, mesh: {} }, fx = rec ? new Proxy(this.fx, { get: (t, k) => k === 'trails' ? [mute, t.trails[1]] : typeof t[k] === 'function' ? t[k].bind(t) : t[k] }) : this.fx, g = { stage: { scene: this.group }, arena: v.arena, fx, sound: silent, eye: v.eye, hud: null, calm: true }, m = this.match = g.match = new Match(g, { who, weapon: WEAPON[who], element: S.element, style: anime ? 'anime' : '' }, { who: who === 'ren' ? 'alden' : 'ren', weapon: 'long', style: '' }, { quiet: true, gap: S.gap, immortal: S.mortal ? 1 : 'both' });
    const d = m.duel; if (S.mortal) d.f[0].armor.heart = 0; d.random = () => 0.999; if (S.cut) { const pick = d.chooseCut; d.chooseCut = (f, ...r) => f.id === 0 ? S.cut : pick.call(d, f, ...r); } this.clock = 0; this.d = 0; this.az = null; this.long = S.dur; let late = 0;
    if (rec) {                                               // the recording stands in for the fighter; the fight underneath only drives the opponent
      const f = m.f[0], c = v.mocap.clips[id]; late = c.lead || 0; this.ghost = new Actor(ASSETS[who], new Duel({ weapon: WEAPON[who], race: ROSTER[who].race }, {}, { gap: 3, seed: 1 }).f[0], this.group); this.spot = { x: f.x, z: f.z, yaw: f.yaw };
      // a recording that travels starts further back, so that the blade arrives at the opponent and not past them
      if (c.near) { const e = m.f[1], k = Math.round(c.hit * c.fps) * 3, D = Math.hypot(e.x - f.x, e.z - f.z), far = c.near + (ROSTER[who].race === 'orc' ? 0.35 : 0) + (c.pos[k + 2] - c.pos[2]) * this.ghost.rig.bind[0].y; this.spot.x = e.x + (f.x - e.x) / D * far; this.spot.z = e.z + (f.z - e.z) / D * far; } if (!c.loop) this.long = Math.max(S.dur + late, (c.start || 0) + c.n / c.fps + 0.35); this.fx.trails[0].dress(null, ROSTER[who].trail);
    }
    this.left = [...S.run.map(([t, f]) => [t + late, f, 0]), ...(S.foe || []).map(([t, f]) => [t + late, f, 1])].sort((a, b) => a[0] - b[0]); this.cut = true;
  }
  end() { this.match?.dispose(); this.ghost?.dispose(); this.match = this.ghost = null; }
  leave() { this.end(); this.v.stage.scene.remove(this.group); }
  step(dt) {
    const m = this.match, slow = m.slowLeft > 0 ? m.slow : 1; if (m.hold <= 0) this.clock += dt * slow; while (this.left.length && this.left[0][0] <= this.clock) { const [, f, i] = this.left.shift(); f(m.f[i]); }
    m.update(dt); const show = (a, on) => { a.model.group.visible = a.sword.group.visible = on; }; if (this.S.solo) show(m.actors[1], false);
    if (this.ghost) { show(m.actors[0], false); this.replay(m.dt); } this.fx.update(m.dt ?? dt);
  }
  replay(dt) {
    const c = this.v.mocap.clips[this.id], g = this.ghost, end = (c.n - 1) / c.fps; let t = Math.max(0, this.clock - (c.start || 0)); if (c.loop) t %= end; g.replay(this.v.mocap, this.id, t, dt, c.loop ? { ...this.spot, stay: true } : this.spot);
    if (!(dt > 0)) return; g.bladeEnds(p0, p1); const v = g.tip ? g.tip.distanceTo(p1) / dt : 0; (g.tip ||= new THREE.Vector3()).copy(p1); if (c.blade !== false && v > 7.5) this.fx.trails[0].push(p0, p1);
  }
  camera(real) {
    const S = this.S, v = this.v, [f, e] = this.match.f, c = v.stage.camera, me = this.ghost ? this.ghost.rig.pos[0] : f, x = S.solo ? me.x : (me.x + e.x) / 2, z = S.solo ? me.z : (me.z + e.z) / 2, k = this.cut ? 1 : 1 - Math.exp(-(S.solo ? 26 : 9) * real); this.at.x += (x - this.at.x) * k; this.at.z += (z - this.at.z) * k; this.cut = false;
    const gap = S.solo ? 0 : Math.hypot(me.x - e.x, me.z - e.z);
    // in a narrow window the camera comes round behind the fighter's shoulder, so that both still fit when they stand far apart
    if (this.az === null) { const a = S.az * Math.PI / 180, room = 9 * 2 * Math.tan(17 * Math.PI / 180) * c.aspect - 1.7, side = Math.abs(Math.sin(a)); this.az = gap * side > room ? Math.sign(a || 1) * Math.max(0.36, Math.asin(Math.min(1, Math.max(0, room / gap)))) : a; }
    const az = this.az + v.spin.az, up = 0.10 + v.spin.up, apart = gap * Math.abs(Math.sin(az)), need = (apart + 1.7) / (2 * Math.tan(17 * Math.PI / 180) * c.aspect), far = Math.min(11, Math.max(S.d * (this.v.booths.length > 1 && this.v.rows ? 0.9 : 1), need)); this.d = this.d && k < 1 ? this.d + (far - this.d) * (1 - Math.exp(-3 * real)) : far; const want = this.d * v.spin.zoom;
    let d = want; const dx = Math.sin(az) * Math.cos(up), dz = Math.cos(az) * Math.cos(up); while (d > 4 && Math.hypot(this.at.x + dx * d, this.at.z + dz * d) > INSIDE) d -= 0.1;   // stay in front of the banners round the arena, with a wider lens instead
    c.fov = 2 * Math.atan(Math.tan(17 * Math.PI / 180) * want / d) * 180 / Math.PI; c.near = 0.08; c.updateProjectionMatrix(); c.up.set(0, 1, 0); c.position.set(this.at.x + Math.sin(az) * Math.cos(up) * d, 0.95 + Math.sin(up) * d, this.at.z + Math.cos(az) * Math.cos(up) * d); c.position.y = Math.max(0.12, c.position.y); c.lookAt(this.at.x, 1.0, this.at.z); c.updateMatrixWorld();
  }
}

export class Viewer {
  async start(canvas, box, o = {}) {
    this.box = box; this.view = canvas; this.ink = canvas.getContext('2d'); const s = this.stage = new Stage(document.createElement('canvas'), { w: box.clientWidth, h: box.clientHeight, ...o }); this.arena = new Arena(s.scene, s); await this.arena.ready; s.fx.uVignette.value = 0.22;
    this.eye = { shake() {}, kick: 0, project: p => { const q = p.clone().project(s.camera); return { x: q.x * 0.5 + 0.5, y: 0.5 - q.y * 0.5, behind: false }; } };
    this.speed = 1; this.who = 'ren'; this.show = 'ours'; this.booths = []; this.spin = { az: 0, up: 0, zoom: 1 }; this.real = 0; new ResizeObserver(() => this.layout()).observe(box);
    let drag = null; canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); }); canvas.addEventListener('pointermove', e => { if (!drag) return; this.spin.az -= (e.clientX - drag[0]) * 0.009; this.spin.up = Math.max(-0.35, Math.min(1.2, this.spin.up + (e.clientY - drag[1]) * 0.006)); drag = [e.clientX, e.clientY]; }); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag = null; });
    canvas.addEventListener('wheel', e => { if (!e.ctrlKey && !e.shiftKey) return; e.preventDefault(); this.spin.zoom = Math.max(0.6, Math.min(1.7, this.spin.zoom * (1 + e.deltaY * 0.001))); }, { passive: false });
  }
  recorded(data) { this.mocap = new Mocap(data); }
  // show: 'ours', 'mixamo' (recorded), 'anime' (src/char/anime.js) or 'both' (every version there is, each in its own window)
  compare(show) { this.show = show; if (this.S) this.play(this.id, true); }
  versions(id) { const all = ['ours', this.mocap?.has(id) && 'mixamo', !(this.scenes ? this.scenes[id].single : id.startsWith('trail-')) && 'anime'].filter(Boolean); return this.show === 'both' ? all : all.includes(this.show) ? [this.show] : ['ours']; }
  play(id, keep) { this.id = id; this.S = (this.scenes || SCENES)[id]; if (!keep) this.spin = { az: 0, up: 0, zoom: 1 }; const want = this.versions(id); if (want.join() !== this.booths.map(b => b.kind).join()) { this.booths.forEach(b => b.leave()); this.booths = want.map(k => new (this.Booth || Booth)(this, k)); this.layout(); } this.again(); }
  cast(who) { this.who = who; this.again(); }
  again() { if (this.S) this.booths.forEach(b => b.begin(this.id, this.who)); }
  // windows stand next to each other on a wide screen and on top of each other on a narrow one
  layout() {
    const n = Math.max(1, this.booths.length), W = this.box.clientWidth, H = this.box.clientHeight; if (!W || !H) return; const wide = 4.6, tall = 2.9, size = (w, h) => Math.min(w / wide, h / tall); this.rows = n > 1 && size(W, H / n) > size(W / n, H); const w = this.rows ? W : (W - GAP * (n - 1)) / n, h = this.rows ? (H - GAP * (n - 1)) / n : H; this.stage.resize(w, h); this.fit(); this.box.dataset.rows = this.rows ? '1' : ''; this.onlayout?.();
  }
  fit() { const s = this.stage, k = s.W / s.w; this.scale = k; this.view.width = Math.round(this.box.clientWidth * k); this.view.height = Math.round(this.box.clientHeight * k); }
  get clock() { return this.booths[0]?.clock || 0; }
  get match() { return this.booths[0]?.match; }
  frame(real) {
    if (!this.booths.length) return; const s = this.stage, was = s.W; s.watch(real * 1000); if (s.W !== was) this.fit(); const dt = Math.min(real, 0.05) * this.speed; this.real += real; this.arena.update(real, this.real); const X = s.fx, step = (this.rows ? s.h : s.w) + GAP;
    for (const b of this.booths) b.step(dt);
    this.booths.forEach((b, i) => {
      for (const o of this.booths) o.group.visible = o === b; b.camera(real); b.match.grade(real, s); X.uSpeed.value = X.uZoom.value = X.uImpact.value = 0; X.uSat.value = 1; s.render();
      const at = Math.round(i * step * this.scale); this.ink.drawImage(s.r.domElement, this.rows ? 0 : at, this.rows ? at : 0);
    });
    if (this.booths.every(b => b.clock > b.long)) this.again();
  }
}
window.MoveViewer = Viewer;
export { Mocap, ROSTER };
