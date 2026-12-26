// Afterimages: frozen copies of a fighter that stay behind for a blink when the body crosses the floor faster than the eye.
import * as THREE from 'three';
import { toonMaterial, figureUniforms } from '../engine/toon.js';
const COUNT = 5, LIFE = 0.20;
export class Echo {
  constructor(actor, scene, colour) {
    const M = actor.model; this.actor = actor; this.scene = scene; this.wait = 0; this.next = 0;
    this.copies = Array.from({ length: COUNT }, () => {
      const u = figureUniforms(M.u.uPal.value, null); u.uFaceBox.value.copy(M.u.uFaceBox.value); u.uFlash.value.set(colour); u.uFade.value = 0; const bones = M.bones.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }), skeleton = new THREE.Skeleton(bones, M.skeleton.boneInverses), group = new THREE.Group(), mat = toonMaterial(u); group.visible = false;
      for (const list of Object.values(M.meshes)) for (const m of list) if (m.layers.isEnabled(1)) { const s = new THREE.SkinnedMesh(m.geometry, mat); s.frustumCulled = false; s.bindMode = 'detached'; s.bind(skeleton, new THREE.Matrix4()); group.add(s); }
      scene.add(group); return { group, bones, skeleton, u, mat, left: 0 };
    });
  }
  // call once per frame after the fighter has been posed; on = the body is moving too fast to follow
  update(dt, on) {
    this.wait -= dt; if (on && dt > 0 && this.wait <= 0) { this.wait = 0.026; const c = this.copies[this.next++ % COUNT]; this.actor.model.root.updateMatrixWorld(true); this.actor.model.bones.forEach((b, i) => c.bones[i].matrixWorld.copy(b.matrixWorld)); c.left = LIFE; }
    const now = this.actor.model.bones[0].matrixWorld.elements;      // a copy only shows once the body has moved on
    for (const c of this.copies) { c.left -= dt; const e = c.bones[0].matrixWorld.elements; c.group.visible = c.left > 0 && Math.hypot(e[12] - now[12], e[13] - now[13], e[14] - now[14]) > 0.34; c.u.uFade.value = 0.42 * Math.max(0, c.left / LIFE); }
  }
  dispose() { for (const c of this.copies) { this.scene.remove(c.group); c.skeleton.dispose(); c.mat.dispose(); } }
}
