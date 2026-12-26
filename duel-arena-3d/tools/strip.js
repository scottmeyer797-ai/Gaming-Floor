// Developer page: plays a scripted exchange and shows it as a strip of pictures.
import * as THREE from 'three'; import { Actor } from '../src/char/actor.js'; import { world } from '../src/engine/toon.js'; import { ASSETS } from '../src/assets/index.js'; import { Mocap } from '../src/char/mocap.js'; import { Duel } from '../src/game/duel.js';
window.strip = (o) => {
  const { A = 'ren', B = 'ren', w = 1500, h = 760, cols = 6, script, times, cam = {} } = o;
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setSize(w, h); r.domElement.style.display = 'block', document.body.appendChild(r.domElement);
  const rows = Math.ceil(times.length / cols), cw = w / cols, ch = h / rows; world.uRes.value.set(cw, ch); world.uShadowOn.value = 0; world.uFogColor.value.set('#8fa3c8'); world.uFogWest.value.set('#8fa3c8');
  const dt0 = new THREE.DepthTexture(4, 4); dt0.compareFunction = THREE.LessEqualCompare; const rt = new THREE.WebGLRenderTarget(4, 4, { depthTexture: dt0 }); world.uShadowMap.value = dt0; r.setRenderTarget(rt); r.clear(); r.setRenderTarget(null);
  const s = new THREE.Scene(); s.background = new THREE.Color('#8fa3c8'); const grid = new THREE.GridHelper(12, 24, 0x445577, 0x7788aa); s.add(grid);
  const d = new Duel({ weapon: o.wa, race: o.ra, tell: o.tell }, { weapon: o.wb, race: o.rb }, { gap: o.gap ?? 0.88, seed: 3 }); if (o.setup) new Function('d', o.setup)(d);
  const act = [new Actor(ASSETS[A], d.f[0], s), new Actor(ASSETS[B], d.f[1], s)]; r.setScissorTest(true); if (o.style) act[0].style = o.style; const rec = o.mocap && new Mocap(o.mocap);
  let i = 0; const T = Math.max(...times) + 0.02, run = script.map(([t, code]) => ({ t, f: new Function('d', 'a', 'b', code) }));
  for (let t = 0; t <= T; t += 1 / 60) {
    while (run.length && run[0].t <= t) run.shift().f(d, d.f[0], d.f[1]);
    d.step(1 / 60); d.takeEvents(); if (o.mocap) act[0].replay(rec, o.id, t, 1 / 60, { x: d.f[0].x, z: d.f[0].z, yaw: d.f[0].yaw, stay: o.stay }); else act[0].update(1 / 60, act[1]); act[1].update(1 / 60, act[0]); if (!o.mocap && i === 0 && t < 0.02) { act[0].update(0, act[1]); act[1].update(0, act[0]); }
    while (i < times.length && times[i] <= t + 1e-6) {
      const c = new THREE.PerspectiveCamera(cam.fov || 30, cw / ch, 0.05, 60), a = (cam.az ?? 90) * Math.PI / 180, mx = cam.solo ? d.f[0].x : (d.f[0].x + d.f[1].x) / 2 * (cam.follow ?? 1), mz = cam.solo ? d.f[0].z : (d.f[0].z + d.f[1].z) / 2 * (cam.follow ?? 1), at = new THREE.Vector3(mx, cam.y ?? 0.95, mz); c.position.set(mx + Math.sin(a) * (cam.d || 5), cam.up ?? 1.3, mz + Math.cos(a) * (cam.d || 5)); c.lookAt(at);
      const x = (i % cols) * cw, y = h - ch * (Math.floor(i / cols) + 1); r.setViewport(x, y, cw, ch); r.setScissor(x, y, cw, ch); s.updateMatrixWorld(true); r.render(s, c); i++;
    }
  }
};
