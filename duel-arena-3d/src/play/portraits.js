// Little pictures of every fighter, photographed from the 3D models the first time they are needed.
import * as THREE from 'three';
import { Model } from '../char/model.js'; import { ASSETS } from '../assets/index.js'; import { world } from '../engine/toon.js';
export function portraits(stage) {
  const r = stage.r, out = {}, cam = new THREE.PerspectiveCamera(20, 1, 0.05, 20);
  // photographed once on black and once on white: the difference tells which pixels are see-through
  const snap = (scene, W, H) => {
    const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), a = new Uint8Array(W * H * 4), b = new Uint8Array(W * H * 4); world.uRes.value.set(W, H * 1.4); cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    for (const [col, buf] of [[0x000000, a], [0xffffff, b]]) { r.setRenderTarget(rt); r.setClearColor(col, 1); r.clear(); r.render(scene, cam); r.readRenderTargetPixels(rt, 0, 0, W, H, buf); } r.setClearColor(0, 0); r.setRenderTarget(null); rt.dispose();
    const c = document.createElement('canvas'); c.width = W; c.height = H; const q = c.getContext('2d'), im = q.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = ((H - 1 - y) * W + x) * 4, o = (y * W + x) * 4, al = 255 - Math.max(0, Math.min(255, b[i + 1] - a[i + 1])); im.data[o + 3] = al; for (let k = 0; k < 3; k++) im.data[o + k] = al ? Math.min(255, a[i + k] * 255 / al) : 0; } q.putImageData(im, 0, 0); return c;
  };
  const take = who => {
    const res = world.uRes.value.clone(), on = world.uShadowOn.value, was = r.getRenderTarget(); world.uShadowOn.value = 0;
    const s = new THREE.Scene(), m = new Model(ASSETS[who]); s.add(m.group); s.updateMatrixWorld(true); const M = m.meta.meta || m.meta, e = M.eye || [0, 1.62, 0.1], k = (M.headR || 0.1) / 0.1; m.u.uHeadPos.value.set(...(M.headCenter || e)); m.u.uHeadInv.value.identity(); m.u.uFade.value = 1;
    const shot = (look, dx, dy, d, az, W, H, fov) => { m.look(look); cam.fov = fov; const a = az * Math.PI / 180; cam.position.set(e[0] + dx + Math.sin(a) * d * k, e[1] + dy * k + 0.01, e[2] + Math.cos(a) * d * k); cam.lookAt(e[0] + dx, e[1] + dy * k, e[2] - 0.06); return snap(s, W, H); };
    out[who] = shot('focus', 0, 0.015, 1.25, 24, 256, 256, 20); out[who + ':eyes'] = shot('fury', 0, 0.004, 1.0, who === 'herald' ? 8 : 12, 1024, 300, 5.2); m.skeleton.dispose(); m.u.uPal.value.dispose();
    world.uRes.value.copy(res); world.uShadowOn.value = on; r.setRenderTarget(was);
  };
  return new Proxy(out, { get(o, k) { if (typeof k === 'string') { const who = k.split(':')[0]; if (!(k in o) && ASSETS[who]) take(who); } return o[k]; } });
}
