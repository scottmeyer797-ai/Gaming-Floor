// Developer page: runs a duel in the real arena with a stepped clock and keeps chosen frames.
import * as THREE from 'three'; import { Stage } from '../src/engine/stage.js'; import { Arena } from '../src/world/arena.js'; import { Effects } from '../src/world/fx.js'; import { Eye } from '../src/play/camera.js'; import { Match } from '../src/play/match.js'; import { loadFonts } from '../src/ui/fonts.js'; import { seeded } from '../src/game/duel.js';
window.run = async (o = {}) => {
  Math.random = seeded(o.seed ?? 5); await loadFonts(); const cv = document.createElement('canvas'); document.body.replaceChildren(cv); const stage = new Stage(cv, { keep: true, auto: false, tier: o.tier ?? 2, w: innerWidth, h: innerHeight }), arena = new Arena(stage.scene, stage); await arena.ready;
  const sound = new Proxy({}, { get: () => () => {} }), eye = new Eye(stage.camera), fx = new Effects(stage.scene, arena), g = { stage, arena, fx, sound, eye, hud: null }; eye.first = !!o.first;
  const m = g.match = new Match(g, o.a || { who: 'ren', temper: 'elf' }, o.b || { who: 'garrok', temper: 'orc', tell: 1.5 }, { gap: o.gap }); window.M = m; window.G = g; if (o.setup) new Function('m', 'g', o.setup)(m, g);
  const out = [], log = [], dt = 1 / 60; let next = 0; const T = o.until || Math.max(...o.times) + 0.01, scale = o.scale || 0.5, want = o.on ? null : [...o.times]; let armed = 0;
  const grab = async tag => { const c = document.createElement('canvas'); c.width = stage.W * scale; c.height = stage.H * scale; c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height); out.push([tag, c.toDataURL('image/jpeg', 0.9)]); };
  for (let t = 0; t < T; t += dt) {
    if (o.script) for (const s of o.script) if (!s.done && t >= s[0]) { s.done = true; new Function('m', 'g', 'f', s[1])(m, g, m.f); }
    m.update(dt); for (const e of m.log.splice(0)) { log.push(`${t.toFixed(2)} ${e.by} ${e.type}${e.spot ? ' ' + e.spot : ''}${e.cause ? ' ' + e.cause : ''}`); if (o.on?.includes(e.type)) armed = o.after ?? 3; }
    arena.update(dt, t, stage.camera); eye.update(dt, m.me(), m.foe(), o.aim); fx.update(m.dt); m.grade(dt, stage); let shoot = false; if (want) { while (next < want.length && want[next] <= t + 1e-6) { next++; shoot = true; } } else if (armed > 0 && --armed === 0) shoot = true;
    if (shoot) { stage.render(); await grab(t.toFixed(2)); if (out.length >= (o.max || 12)) break; }
  }
  return { out, log };
};
