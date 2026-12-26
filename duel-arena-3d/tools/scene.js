// Developer page: an arena seen from chosen camera positions, with two fighters in it.
import * as THREE from 'three'; import { Stage } from '../src/engine/stage.js'; import { paintSky } from '../src/world/sky.js'; import { loadFonts } from '../src/ui/fonts.js'; import { openArena } from '../src/world/arenas/index.js'; import { Actor } from '../src/char/actor.js'; import { Duel } from '../src/game/duel.js'; import { ASSETS } from '../src/assets/index.js';
window.skySheet = () => { document.body.replaceChildren(paintSky()); };
window.build = async (o = {}) => {
  await loadFonts();
  const cv = document.createElement('canvas'); document.body.replaceChildren(cv); const S = window.S = new Stage(cv, { keep: true, auto: false, tier: o.tier ?? 2, w: innerWidth, h: innerHeight }), t = performance.now(); window.A = await openArena(o.arena || 'dawn', S.scene, S);
  if (o.duel !== false) { const D = new Duel({ weapon: 'long', race: 'human' }, { weapon: 'long', race: 'human' }, { gap: 1.5, seed: 1 }), ax = o.axis ?? Math.PI; const [a, b] = ['ren', 'herald'].map((n, i) => new Actor(ASSETS[n], D.f[i], S.scene)); D.f.forEach((f, i) => { const s = i ? 1 : -1; f.x = Math.sin(ax) * 1.2 * s; f.z = Math.cos(ax) * 1.2 * s; f.yaw = ax + (i ? Math.PI : 0); }); for (let i = 0; i < 40; i++) { a.update(1 / 40, b); b.update(1 / 40, a); } }
  S.fx.uVignette.value = 0.3; return Math.round(performance.now() - t);
};
window.shoot = (q, time = 1) => { const c = S.camera; c.fov = q.fov || 50; c.position.set(...q.pos); c.lookAt(new THREE.Vector3(...q.at)); c.updateProjectionMatrix(); c.updateMatrixWorld(); A.update(0.016, time); Object.entries(q.fx || {}).forEach(([k, v]) => { S.fx[k].value = v; }); const t = performance.now(); S.render(); S.r.getContext().finish(); return [Math.round(performance.now() - t), S.polys, S.r.info.render.calls]; };
