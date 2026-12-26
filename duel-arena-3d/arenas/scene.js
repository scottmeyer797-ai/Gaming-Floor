// The arena chooser's 3D side: the real arenas with two computer fighters duelling in them.
import * as THREE from 'three';
import { Stage } from '../src/engine/stage.js'; import { Effects } from '../src/world/fx.js'; import { Match } from '../src/play/match.js'; import { loadFonts } from '../src/ui/fonts.js'; import { ARENAS, openArena } from '../src/world/arenas/index.js'; import { PLACES } from '../src/assets/arenas/index.js';
const silent = new Proxy({}, { get: () => () => 0 }), D = Math.PI / 180, FRONT = 53, PAIRS = [['ren', 'elf', 'herald', 'herald'], ['sylwen', 'elf', 'garrok', 'orc'], ['alden', 'dwarf', 'ren', 'elf'], ['borin', 'dwarf', 'sylwen', 'elf']];   // FRONT: the side to stand on (degrees) to face an arena's best view
export class Viewer {
  async start(canvas, box, o = {}) {
    await loadFonts(); const s = this.stage = new Stage(canvas, { w: box.clientWidth, h: box.clientHeight, ...o }); this.canvas = canvas; this.view = 'duel'; this.real = 0; this.n = 0; this.mid = new THREE.Vector3(); this.turn = 0; this.up = 0; s.fx.uVignette.value = 0.22; new ResizeObserver(() => s.resize(box.clientWidth, box.clientHeight)).observe(box);
    this.eye = { shake() {}, kick: 0, project: p => { const q = p.clone().project(s.camera); return { x: q.x * 0.5 + 0.5, y: 0.5 - q.y * 0.5, behind: false }; } };
    let drag = null; canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); }); canvas.addEventListener('pointermove', e => { if (!drag) return; this.held = 4; this.turn += (e.clientX - drag[0]) * 0.006; this.up = Math.max(-0.3, Math.min(1, this.up + (e.clientY - drag[1]) * 0.004)); drag = [e.clientX, e.clientY]; }); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag = null; });
  }
  // moves to another arena; when asked again while building, the last choice wins
  async go(id) {
    this.goal = id; if (this.busy) return this.busy; const run = async () => {
      while (this.arena?.id !== this.goal) { this.match?.dispose(); this.match = null; const a = this.arena = await openArena(this.goal, this.stage.scene, this.stage, this.arena); if (this.fx) { this.fx.arena = a; this.fx.clear(); } else this.fx = new Effects(this.stage.scene, a); this.fx.gore = false; this.turn = this.up = 0; this.held = 2; this.duel(); await new Promise(r => setTimeout(r)); }
    }; this.busy = run(); try { await this.busy; } finally { this.busy = null; }
  }
  duel() { this.match?.dispose(); this.fx.clear(); const [a, ta, b, tb] = PAIRS[this.n++ % PAIRS.length], A = (who, temper) => ({ who, temper, tell: 1.25 }); this.match = new Match({ stage: this.stage, arena: this.arena, fx: this.fx, sound: silent, eye: this.eye, hud: null, calm: true }, A(a, ta), A(b, tb), { quiet: true, axis: (90 - FRONT + 90) * D, gap: 2.0 }); this.mid.set(0, 0, 0); }
  frame(real) {
    const m = this.match; if (!m || this.busy) return; this.stage.watch(real * 1000); this.real += real; m.update(real); if (m.winner !== undefined && m.t - m.endAt > 5) { this.duel(); return; }
    this.arena.update(real, this.real); this.fx.update(m.dt); this.camera(real); m.grade(real, this.stage); this.stage.fx.uSpeed.value = this.stage.fx.uZoom.value = this.stage.fx.uImpact.value = 0; this.stage.render();
  }
  camera(real) {
    this.held = Math.max(0, (this.held || 0) - real); if (!this.held) this.turn += real * (this.view === 'wide' ? 0.10 : 0.06); const [f, e] = this.match.f, k = 1 - Math.exp(-3 * real), c = this.stage.camera, wide = this.view === 'wide', a = FRONT * D + this.turn, tall = Math.max(1, 1.5 / c.aspect); this.mid.x += ((f.x + e.x) / 2 - this.mid.x) * k; this.mid.z += ((f.z + e.z) / 2 - this.mid.z) * k;
    const d = wide ? 10.6 : Math.min(8, (4.6 + Math.max(0, Math.hypot(f.x - e.x, f.z - e.z) - 2) * 0.9) * tall), x = wide ? 0 : this.mid.x, z = wide ? 0 : this.mid.z, h = (wide ? 3.0 : 1.35) + this.up * (wide ? 5 : 3); c.fov = wide ? 64 : 48; c.near = 0.1; c.updateProjectionMatrix(); c.up.set(0, 1, 0); c.position.set(x + Math.cos(a) * d, Math.max(0.4, h), z + Math.sin(a) * d); const r = Math.hypot(c.position.x, c.position.z); if (r > 11.6) { c.position.x *= 11.6 / r; c.position.z *= 11.6 / r; }
    c.lookAt(x, wide ? 3.0 : 1.55 - this.up * 0.6, z); c.updateMatrixWorld();
  }
}
window.ArenaViewer = Viewer; window.ARENAS = ARENAS.map(({ id, name, vibe }) => ({ id, name, vibe, pic: PLACES[id] }));
