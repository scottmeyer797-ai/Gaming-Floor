// Developer page: shows a fighter from several sides.
import * as THREE from 'three'; import { Model } from '../src/char/model.js'; import { world } from '../src/engine/toon.js'; import { ASSETS } from '../src/assets/index.js';
import { loadFonts } from '../src/ui/fonts.js';
window.view = async (name, shots, w, h, cols, o = {}) => { await loadFonts();
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setSize(w, h); document.body.appendChild(r.domElement);
  world.uShadowOn.value = 0; const rows = Math.ceil(shots.length / cols), cw = w / cols, ch = h / rows; world.uRes.value.set(cw, ch); world.uFogColor.value.set('#8fa3c8'); world.uFogWest.value.set('#8fa3c8');
  const dt = new THREE.DepthTexture(4, 4); dt.compareFunction = THREE.LessEqualCompare; const rt = new THREE.WebGLRenderTarget(4, 4, { depthTexture: dt }); world.uShadowMap.value = dt; r.setRenderTarget(rt); r.clear(); r.setRenderTarget(null);
  const s = new THREE.Scene(); s.background = new THREE.Color('#8fa3c8'); const m = new Model(ASSETS[name], o); s.add(m.group); m.group.updateMatrixWorld(true); if (o.look) m.look(o.look);
  r.setScissorTest(true);
  shots.forEach((q, i) => { const c = new THREE.PerspectiveCamera(q.fov || 26, cw / ch, 0.05, 50), a = q.az * Math.PI / 180, t = new THREE.Vector3(...(q.at || [0, 0.92, 0])); c.position.set(t.x + Math.sin(a) * q.d, t.y + (q.up || 0.15), t.z + Math.cos(a) * q.d); c.lookAt(t); c.layers.enable(1); const x = (i % cols) * cw, y = h - ch * (Math.floor(i / cols) + 1); r.setViewport(x, y, cw, ch); r.setScissor(x, y, cw, ch); r.render(s, c); });
  return r.info.render.triangles;
};
