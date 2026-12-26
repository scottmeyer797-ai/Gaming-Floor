// Loads a sculpted fighter and builds the moving model: skeleton, body, ink outline.
import * as THREE from 'three';
import { toonMaterial, lineMaterial, paletteTexture, figureUniforms } from '../engine/toon.js';
import { paintFace, FACES, lookCell } from './face.js'; import { wearCrest } from './crest.js';

export function geometry(g, buf) {
  const at = (T, off, n) => new T(buf, off, n), P = at(Int16Array, g.pos, g.nv * 3), pos = new Float32Array(g.nv * 3), k = g.scale / 32767;
  for (let i = 0; i < pos.length; i++) pos[i] = P[i] * k;
  const G = new THREE.BufferGeometry(), set = (n, a, s, norm) => G.setAttribute(n, new THREE.BufferAttribute(a, s, norm));
  set('position', pos, 3); set('normal', at(Int8Array, g.nor, g.nv * 3), 3, true); set('aInfo', at(Uint8Array, g.info, g.nv * 3), 3, true); set('aMat', at(Uint8Array, g.mat, g.nv), 1);
  set('skinIndex', at(Uint8Array, g.si, g.nv * 4), 4); set('skinWeight', at(Uint8Array, g.sw, g.nv * 4), 4, true);
  G.setIndex(new THREE.BufferAttribute(g.big ? at(Uint32Array, g.idx, g.ni) : at(Uint16Array, g.idx, g.ni), 1));
  return G;
}
// The same points split into two pieces, head and the rest, so the head can be left out when looking through its eyes.
function split(G, isHead) {
  const ix = G.index.array, si = G.attributes.skinIndex.array, sw = G.attributes.skinWeight.array, main = v => { let b = 0; for (let k = 1; k < 4; k++) if (sw[v * 4 + k] > sw[v * 4 + b]) b = k; return si[v * 4 + b]; }, out = [[], []];
  for (let i = 0; i < ix.length; i += 3) (isHead[main(ix[i])] ? out[1] : out[0]).push(ix[i], ix[i + 1], ix[i + 2]);
  return out.map(list => { if (!list.length) return null; const g = new THREE.BufferGeometry(); for (const n in G.attributes) g.setAttribute(n, G.attributes[n]); g.setIndex(new THREE.BufferAttribute(new ix.constructor(list), 1)); return g; });
}
const faces = new Map(), KEEP = 5;      // painted faces are big, so only the last few stay in memory
function faceOf(name) {
  const t = faces.get(name) || paintFace(FACES[name]); faces.delete(name); faces.set(name, t);
  if (faces.size > KEEP) { const [old, tex] = faces.entries().next().value; faces.delete(old); tex.dispose(); tex.far?.dispose(); } return t;
}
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
    const face = faceOf(meta.name);
    this.u = figureUniforms(paletteTexture(o.pal || meta.pal), face); this.u.uFaceBox.value.set(...meta.faceBox); wearCrest(this.u, meta.name);
    this.meshes = {}; this.headMeshes = []; const isHead = []; meta.bones.forEach((b, i) => { isHead[i] = b.name === 'head' || (b.parent >= 0 && isHead[b.parent]); });
    const fill = toonMaterial(this.u), line = lineMaterial(this.u, o.line ?? 2.3);
    for (const [name, g] of Object.entries(meta.groups)) {
      this.meshes[name] = []; const pieces = asset['_' + name] ||= split(geometry(g, buf), isHead);
      pieces.forEach((G, piece) => { if (G) [fill, line].forEach((m, i) => { const s = new THREE.SkinnedMesh(G, m); s.frustumCulled = false; s.bindMode = 'detached'; s.bind(this.skeleton, new THREE.Matrix4()); if (!i) s.layers.enable(1); this.group.add(s); this.meshes[name].push(s); if (piece) this.headMeshes.push(s); }); });   // bones already carry the world position, so the mesh itself stays at the origin
    }
    this.look('calm');
  }
  look(n) { if (n === this.lookName) return; this.lookName = n; const [x, y] = lookCell(n); this.u.uFaceCell.value.set(x, y); }
  hideHead(on) { if (on === this.headless) return; this.headless = on; for (const m of this.headMeshes) if (on) m.layers.disable(0); else m.layers.enable(0); }   // it still casts its shadow
  show(group, on) { for (const m of this.meshes[group] || []) m.visible = on; }
}
