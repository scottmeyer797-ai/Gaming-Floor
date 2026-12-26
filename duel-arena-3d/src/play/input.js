// Mouse, keyboard and gamepad become the same few intentions the rules understand.
import { spotFromStar } from '../game/duel.js';
const KEYS = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyR: 'patch', KeyQ: 'guard' };
const TAPS = { Space: 'dodge', KeyE: 'disarm', KeyF: 'kick', KeyV: 'view', KeyM: 'mute', KeyH: 'hints', Escape: 'pause', KeyP: 'pause', KeyN: 'skip', Enter: 'next', KeyU: 'clean', KeyT: 'again' };
export class Input {
  constructor(el) {
    this.el = el; this.held = {}; this.stick = [0, 0]; this.spot = 'heart'; this.sens = 1; this.handlers = {}; this.locked = false; this.enabled = false; this.pointer = null; this.anchor = null; this.pad = null; this.padWas = {}; this.device = 'mouse'; this.invert = false;
    addEventListener('keydown', e => { if (e.repeat) { if (this.enabled && (e.code === 'Space' || e.code.startsWith('Arrow'))) e.preventDefault(); return; } if (this.enabled) { if (KEYS[e.code]) { this.held[KEYS[e.code]] = true; if (e.code === 'KeyQ') this.quick = true; e.preventDefault(); } if (TAPS[e.code]) { e.preventDefault(); this.fire(TAPS[e.code]); } this.device = 'mouse'; } else if (['mute', 'pause', 'clean', 'again'].includes(TAPS[e.code])) this.fire(TAPS[e.code]); else if (e.code === 'Space' && document.body.classList.contains('theatre')) { e.preventDefault(); this.fire('play'); } else if (e.code.startsWith('Arrow') && !(e.target.type === 'range' && /Left|Right/.test(e.code))) { e.preventDefault(); this.fire(e.code.slice(5).toLowerCase()); } });
    addEventListener('keyup', e => { if (KEYS[e.code]) this.held[KEYS[e.code]] = false; }); addEventListener('blur', () => { this.release(); this.fire('blur'); });
    addEventListener('mousedown', e => { if (!this.enabled || (e.target !== el && !this.locked)) return; e.preventDefault(); this.device = 'mouse'; this.fire('click'); if (e.button === 0) this.fire('strike'); else if (e.button === 2) this.held.guard = this.quick = true; else if (e.button === 1) this.fire('kick'); });
    addEventListener('mouseup', e => { if (e.button === 2) this.held.guard = false; }); addEventListener('contextmenu', e => { if (this.enabled || e.target === el) e.preventDefault(); });
    addEventListener('mousemove', e => { if (!this.enabled) return; if (this.locked) { const k = 0.0062 * this.sens, c = v => Math.max(-250, Math.min(250, v)); this.push(c(e.movementX) * k, -c(e.movementY) * k); } else this.pointer = [e.clientX, e.clientY]; });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; if (was && !this.locked) this.fire('unlock'); });
  }
  on(name, fn) { this.handlers[name] = fn; }
  fire(name) { this.handlers[name]?.(); }
  release() { this.held = {}; this.quick = false; }
  push(dx, dy) { let [x, y] = this.stick; x += dx; y += dy; const l = Math.hypot(x, y); if (l > 1.12) { x *= 1.12 / l; y *= 1.12 / l; } this.stick = [x, y]; }
  async lock() { if (this.locked || !this.el.requestPointerLock) return; try { await this.el.requestPointerLock({ unadjustedMovement: true }); } catch { try { await this.el.requestPointerLock(); } catch { /* plain mouse works too */ } } }
  unlock() { if (this.locked) document.exitPointerLock(); }
  // anchor: where the foe stands on screen and how big, used when the mouse is not captured
  poll() {
    if (!this.locked && this.pointer && this.anchor && this.device === 'mouse') { const a = this.anchor; let x = (this.pointer[0] - a.x) / a.s, y = -(this.pointer[1] - a.y) / a.s; const l = Math.hypot(x, y); if (l > 1.12) { x *= 1.12 / l; y *= 1.12 / l; } this.stick = [x, y]; }
    const p = [...(navigator.getGamepads?.() || [])].find(g => g && g.connected && g.mapping === 'standard'); this.pad = p || null; this.move = [0, 0];
    if (p) {
      const dz = v => Math.abs(v) < 0.22 ? 0 : (v - Math.sign(v) * 0.22) / 0.78, b = i => p.buttons[i]?.pressed || (p.buttons[i]?.value || 0) > 0.4, tap = (i, n) => { const d = b(i); if (d && !this.padWas[i]) { this.device = 'pad'; this.fire(n); } this.padWas[i] = d; };
      this.move = [dz(p.axes[0]), -dz(p.axes[1])]; const rx = p.axes[2] || 0, ry = -(p.axes[3] || 0); if (Math.hypot(rx, ry) > 0.35) { this.device = 'pad'; this.stick = [rx * 1.05, ry * 1.05]; } else if (this.device === 'pad') this.stick = [this.stick[0] * 0.75, this.stick[1] * 0.75];
      tap(7, 'strike'); tap(0, 'dodge'); tap(1, 'kick'); tap(3, 'disarm'); tap(11, 'view'); tap(9, 'pause'); tap(12, 'up'); tap(13, 'down'); tap(14, 'left'); tap(15, 'right'); const sx = Math.abs(this.move[0]) > 0.6 ? Math.sign(this.move[0]) : 0, sy = Math.abs(this.move[1]) > 0.6 ? Math.sign(this.move[1]) : 0; if (sx && sx !== this.sxWas) this.fire(sx > 0 ? 'right' : 'left'); if (sy && sy !== this.syWas) this.fire(sy > 0 ? 'up' : 'down'); this.sxWas = sx; this.syWas = sy; this.padGuard = b(6); this.padPatch = b(2); if (b(10)) this.padRun = true; if (!this.move[0] && !this.move[1]) this.padRun = false; if (this.padGuard || this.move[0] || this.move[1]) this.device = 'pad';
    } else { this.padGuard = this.padPatch = this.padRun = false; }
  }
  // hand the current intentions to a fighter
  drive(f) {
    const h = this.held, i = f.input; i.guard = !!(h.guard || this.padGuard || this.quick); this.quick = false;   // quick: a tap shorter than one frame still counts
    this.spot = spotFromStar(this.stick[0], this.stick[1], i.guard, this.spot); i.aim = this.spot;
    const x = (h.right ? 1 : 0) - (h.left ? 1 : 0) + this.move[0], z = (h.up ? 1 : 0) - (h.down ? 1 : 0) + this.move[1]; i.mx = Math.max(-1, Math.min(1, x)); i.mz = Math.max(-1, Math.min(1, z)); i.sprint = !!(h.sprint || this.padRun); i.patch = !!(h.patch || this.padPatch);
  }
}
