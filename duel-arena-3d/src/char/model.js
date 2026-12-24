// Loads a sculpted fighter and builds the moving model: skeleton, body, ink outline.
import * as THREE from 'three';
import { toonMaterial, lineMaterial, paletteTexture, figureUniforms } from '../engine/toon.js';
import { paintFace, FACES, lookCell } from './face.js';

export function geometry(g, buf) {
  const at = (T, off, n) => new T(buf, off, n), P = at(Int16Array, g.pos, g.nv * 3), pos = new Float32Array(g.nv * 3), k = g.scale / 32767;
  for (let i = 0; i < pos.length; i++) pos[i] = P[i] * k;
  const G = new THREE.BufferGeometry(), set = (n, a, s, norm) => G.setAttribute(n, new THREE.BufferAttribute(a, s, norm));
  set('position', pos, 3); set('normal', at(Int8Array, g.nor, g.nv * 3), 3, true); set('aInfo', at(Uint8Array, g.info, g.nv * 3), 3, true); set('aMat', at(Uint8Array, g.mat, g.nv), 1);
  set('skinIndex', at(Uint8Array, g.si, g.nv * 4), 4); set('skinWeight', at(Uint8Array, g.sw, g.nv * 4), 4, true);
  G.setIndex(new THREE.BufferAttribute(g.big ? at(Uint32Array, g.idx, g.ni) : at(Uint16Array, g.idx, g.ni), 1));
  return G;
}
const faces = {};
export class Model {
  constructor(asset, o = {}) {
    const { meta, buf } = asset; this.meta = meta;
    this.group = new THREE.Group(); this.root = new THREE.Group(); this.group.add(this.root); this.bones = meta.bones.map(b => { const x = new THREE.Bone(); x.name = b.name; return x; });
    this.bone = {}; meta.bones.forEach((b, i) => {
      const p = b.parent >= 0 ? meta.bones[b.parent].pos : [0, 0, 0]; this.bones[i].position.set(b.pos[0] - p[0], b.pos[1] - p[1], b.pos[2] - p[2]); this.bone[b.name] = this.bones[i];
      (b.parent >= 0 ? this.bones[b.parent] : this.root).add(this.bones[i]);
    });
    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.bones);
    const face = faces[meta.name] ||= paintFace(FACES[meta.name]);
    this.u = figureUniforms(paletteTexture(o.pal || meta.pal), face); this.u.uFaceBox.value.set(...meta.faceBox);
    this.meshes = {};
    const fill = toonMaterial(this.u), line = lineMaterial(this.u, o.line ?? 2.3);
    for (const [name, g] of Object.entries(meta.groups)) {
      const G = asset['_' + name] ||= geometry(g, buf), pair = [fill, line].map((m, i) => { const s = new THREE.SkinnedMesh(G, m); s.frustumCulled = false; s.bindMode = 'detached'; s.bind(this.skeleton, new THREE.Matrix4()); if (!i) s.layers.enable(1); this.group.add(s); return s; });   // bones already carry the world position, so the mesh itself stays at the origin
      this.meshes[name] = pair;
    }
    this.look('calm');
  }
  look(n) { if (n === this.lookName) return; this.lookName = n; const [x, y] = lookCell(n); this.u.uFaceCell.value.set(x, y); }
  show(group, on) { for (const m of this.meshes[group] || []) m.visible = on; }
}
