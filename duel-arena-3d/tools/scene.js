// Developer page: the arena seen from chosen camera positions.
import * as THREE from 'three'; import { Stage } from '../src/engine/stage.js'; import { makeSky, paintSky } from '../src/world/sky.js'; import { loadFonts } from '../src/ui/fonts.js';
window.skySheet = () => { document.body.replaceChildren(paintSky()); };
window.build = async (o = {}) => {
  await loadFonts();
  const cv = document.createElement('canvas'); document.body.replaceChildren(cv); const S = window.S = new Stage(cv, { keep: true, auto: false, tier: o.tier ?? 2, w: innerWidth, h: innerHeight }); const t = performance.now();
  if (o.arena === false) S.scene.add(makeSky()); else { const { Arena } = await import('../src/world/arena.js'); window.A = new Arena(S.scene, S); await A.ready; }
  return Math.round(performance.now() - t);
};
window.shoot = (q, time = 1) => { const c = S.camera; c.fov = q.fov || 50; c.position.set(...q.pos); c.lookAt(new THREE.Vector3(...q.at)); c.updateProjectionMatrix(); c.updateMatrixWorld(); window.A?.update?.(0.016, time, c); Object.entries(q.fx || {}).forEach(([k, v]) => { S.fx[k].value = v; }); const t = performance.now(); S.render(); S.r.getContext().finish(); return [Math.round(performance.now() - t), S.polys]; };
