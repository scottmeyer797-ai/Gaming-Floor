// Colossal statues: one of our own fighters is posed once, frozen into plain stone or ice and blown up to the size of a tower.
import * as THREE from 'three';
import { Actor } from '../../char/actor.js'; import { idle, pose } from '../../char/poses.js'; import { Duel } from '../../game/duel.js'; import { ASSETS } from '../../assets/index.js'; import { toonMaterial, lineMaterial, paletteTexture, figureUniforms } from '../../engine/toon.js';
const POSES = {
  kneel: { hip: [0, -0.46, -0.02], hipR: [0, 0.06, 0], chestR: [0, 0.22, 0], headR: [0, 0.34, 0], look: 0, g: [0, 0.02, 0.44], b: [0, -1, 0.03], e: [1, 0, 0], two: 1, poleL: [0.5, 0.2, 0], poleR: [-0.5, 0.2, 0], fl: [0.12, 0, 0.28, 0.05, 0, 0], fr: [-0.12, 0.02, -0.34, -0.12, 1.05, 0], quick: 0 },
  vigil: { hip: [0, 0, 0], hipR: [0, 0, 0], chestR: [0, 0.02, 0], headR: [0, 0.16, 0], look: 0, g: [0, -0.24, 0.36], b: [0, -1, 0.02], e: [1, 0, 0], two: 1, fl: [0.15, 0, 0.03, 0.3, 0, 0], fr: [-0.15, 0, -0.03, -0.3, 0, 0] },
  salute: { hip: [0, 0, 0], hipR: [0, 0, 0], chestR: [0, -0.03, 0], headR: [0, 0, 0], look: 0, g: [-0.02, -0.10, 0.30], b: [0, 1, 0.02], e: [1, 0, 0], two: 1, fl: [0.11, 0, 0.02, 0.25, 0, 0], fr: [-0.11, 0, -0.02, -0.25, 0, 0] },
};
const hex = c => '#' + c.getHexString();
// tone: { dark, light, shadeDark, shadeLight, blade, glow }; returns a group standing at the origin, `tall` metres high for a standing human
export function statue(who, how, tone, { weapon = 'great', size = 10, line = 2.2, rim = 0.6 } = {}) {
  const f = new Duel({ weapon, race: 'human' }, {}, { gap: 3, seed: 1 }).f[0], hold = new THREE.Scene(), a = new Actor(ASSETS[who], f, hold); f.x = f.z = f.yaw = 0; a.time = 1; a.choose = () => pose(idle(f, 1, [0, 0]), POSES[how] || how); for (let i = 0; i < 90; i++) a.update(1 / 30, null); hold.updateMatrixWorld(true);
  const mix = (p, q, k) => hex(new THREE.Color(p).lerp(new THREE.Color(q), k)), recolour = list => list.map(p => { const c = new THREE.Color(p.c), l = Math.min(1, (c.r * 0.3 + c.g * 0.55 + c.b * 0.15) * 1.15); return { c: mix(tone.dark, tone.light, l), s: mix(tone.shadeDark, tone.shadeLight, l), kind: 'stone', rim }; });
  const out = new THREE.Group(), v = new THREE.Vector3(), n = new THREE.Vector3(), M = new THREE.Matrix4(), T = new THREE.Matrix4(), add = (geo, u) => { const m = new THREE.Mesh(geo, toonMaterial(u, { env: true })), l = new THREE.Mesh(geo, lineMaterial(u, line)); m.layers.enable(1); m.frustumCulled = l.frustumCulled = false; out.add(m, l); };
  const body = figureUniforms(paletteTexture(recolour(a.model.meta.pal))); a.model.skeleton.update();
  for (const name in a.model.meshes) { if (name === 'plate' && !f.armor.heart) continue; for (const s of a.model.meshes[name]) {
    if (s.material.side === THREE.BackSide) continue; const g = s.geometry, P = g.attributes.position, N = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, p = new Float32Array(P.count * 3), q = new Float32Array(P.count * 3), B = a.model.skeleton.boneMatrices;
    for (let i = 0; i < P.count; i++) { const e = M.elements.fill(0); for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w) { const o = si.getComponent(i, k) * 16; for (let j = 0; j < 16; j++) e[j] += B[o + j] * w; } } v.fromBufferAttribute(P, i).applyMatrix4(M).toArray(p, i * 3); n.fromBufferAttribute(N, i).transformDirection(M).toArray(q, i * 3); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.BufferAttribute(q, 3)); G.setAttribute('aMat', g.attributes.aMat.clone()); const inf = g.attributes.aInfo.clone(); for (let i = 0; i < inf.count; i++) { inf.setY(i, 0); inf.setZ(i, 0); } G.setAttribute('aInfo', inf); G.setIndex(g.index.clone()); add(G, body);
  } }
  const W = a.sword.group.children[0], G = W.geometry.clone(); T.copy(W.matrixWorld); G.applyMatrix4(T); const blade = tone.blade || tone.light; add(G, figureUniforms(paletteTexture(['blade', 'dark', 'dark', 'dark', 'gem', 'blade'].map(k => ({ c: k === 'blade' ? blade : k === 'gem' ? tone.glow || tone.light : mix(tone.dark, tone.light, 0.35), s: k === 'blade' ? tone.shadeLight : tone.shadeDark, glow: k === 'gem' ? tone.glow : undefined, kind: 'stone', rim })))));
  a.dispose(); out.scale.setScalar(size / 1.78); return out;
}
