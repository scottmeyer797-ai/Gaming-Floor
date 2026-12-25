// Visual bible sheets, rendered from the same 3D fighters the game uses.
import * as THREE from 'three';
import { Model } from '../src/char/model.js'; import { Actor } from '../src/char/actor.js'; import { Duel } from '../src/game/duel.js';
import { world } from '../src/engine/toon.js'; import { ROSTER } from '../src/play/roster.js'; import { ASSETS } from '../src/assets/index.js'; import { loadFonts } from '../src/ui/fonts.js';

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), gray = a => { const l = a[0] * .3 + a[1] * .55 + a[2] * .15; return [l, l, l]; };

export const STYLES = {
  A: { title: 'A  Dawnline', note: 'Bright anime cel shading, thin ink line, gold and red edge light. What the 3D arena looks like today.',
    line: 2.3, head: 1, bg: ['#3a2340', '#c96a52'], ink: '#fff4e2', card: 'rgba(20,10,30,.35)', key: [1.05, 1, .93], fill: [.93, .92, 1.06], east: [1, .86, .56], west: [1, .2, .22], pal: p => p },
  B: { title: 'B  Ink Chronicle', note: 'Muted earthy colours, heavy brush outline, flat light on parchment. Grimmer, more medieval.',
    line: 4.6, head: 1, bg: ['#ece2c9', '#cdbb93'], ink: '#2b1d14', card: 'rgba(90,60,30,.10)', key: [1, .97, .9], fill: [.82, .8, .8], east: [.9, .85, .7], west: [.3, .2, .18],
    pal: p => ({ ...p, c: hex(mix(mix(rgb(p.c), gray(rgb(p.c)), .55), [150, 118, 80], .14)), s: hex(mix(mix(rgb(p.s), gray(rgb(p.s)), .55), [50, 32, 24], .3)), rim: 0, gloss: (p.gloss || 0) * .4 }) },
  C: { title: 'C  Mochi Pop', note: 'Soft pastel colours, bigger heads, gentle shadows. Cute and playful, matches the Mochi Ninja brand.',
    line: 3, head: 1.42, bg: ['#fff1f4', '#cfe8ff'], ink: '#4a2b4f', card: 'rgba(255,255,255,.55)', key: [1.08, 1.05, 1.02], fill: [1.06, 1.02, 1.08], east: [1, .95, .8], west: [1, .72, .82],
    pal: p => { const c = mix(rgb(p.c), [255, 244, 240], p.kind === 'skin' ? .05 : .2); return { ...p, c: hex(c), s: hex(mix(c, mix(rgb(p.s), [255, 190, 215], .2), .55)), rim: .5 }; } },
};
const NAMES = { ren: 'Ren · human', sylwen: 'Sylwen · elf', borin: 'Borin · dwarf', garrok: 'Garrok · orc', alden: 'Alden · master', herald: 'The Herald' };

let r;
function setup(st) {
  if (!r) {
    r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.outputColorSpace = THREE.LinearSRGBColorSpace;
    const dt = new THREE.DepthTexture(4, 4); dt.compareFunction = THREE.LessEqualCompare; const rt = new THREE.WebGLRenderTarget(4, 4, { depthTexture: dt }); world.uShadowMap.value = dt; r.setRenderTarget(rt); r.clear(); r.setRenderTarget(null);
  }
  world.uShadowOn.value = 0; world.uKey.value.setRGB(...st.key); world.uFill.value.setRGB(...st.fill); world.uRimEast.value.setRGB(...st.east); world.uRimWest.value.setRGB(...st.west);
  world.uSun.value.set(.55, .6, .58).normalize();
}
function make(st, who) {
  const a = ASSETS[who], m = new Model(a, { pal: a.meta.pal.map(st.pal), line: st.line });
  m.bone.head.scale.setScalar(st.head); m.group.updateMatrixWorld(true);
  const M = m.meta.meta || m.meta; m.u.uHeadPos.value.set(...(M.headCenter || M.eye || [0, 1.62, .1]));
  return m;
}
// draws one view of a scene into the sheet; alpha in the frame is glow, so it is made solid where anything was drawn
function view(q, scene, cam, x, y, w, h) {
  r.setSize(w, h, false); world.uRes.value.set(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const px = [];
  for (const col of [0x000000, 0xffffff]) { r.setClearColor(col, 1); r.clear(); r.render(scene, cam); const b = new Uint8Array(w * h * 4); r.getContext().readPixels(0, 0, w, h, r.getContext().RGBA, r.getContext().UNSIGNED_BYTE, b); px.push(b); }
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), [a, b] = px;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const s = ((h - 1 - j) * w + i) * 4, o = (j * w + i) * 4, al = Math.max(0, Math.min(255, 255 - (b[s + 1] - a[s + 1])));
    for (let k = 0; k < 3; k++) im.data[o + k] = al ? Math.min(255, a[s + k] * 255 / al) : 0; im.data[o + 3] = al;
  }
  g.putImageData(im, 0, 0); q.drawImage(c, x, y);
}
const camAt = (az, d, t, fov, up = .1) => { const c = new THREE.PerspectiveCamera(fov, 1, .05, 60), a = az * Math.PI / 180; c.position.set(t[0] + Math.sin(a) * d, t[1] + up, t[2] + Math.cos(a) * d); c.lookAt(...t); return c; };
function sheet(st, W, H) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const q = c.getContext('2d');
  const gr = q.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, st.bg[0]); gr.addColorStop(1, st.bg[1]); q.fillStyle = gr; q.fillRect(0, 0, W, H);
  return [c, q];
}
const text = (q, st, s, x, y, size, weight = 700, align = 'left') => { q.fillStyle = st.ink; q.textAlign = align; q.font = `${weight} ${size}px "Saira Extra Condensed", sans-serif`; q.fillText(s, x, y); };
const card = (q, st, x, y, w, h) => { q.fillStyle = st.card; q.fillRect(x, y, w, h); };
const one = m => { const s = new THREE.Scene(); s.add(m.group); s.updateMatrixWorld(true); return s; };
const height = m => { const b = new THREE.Box3(); for (const [n, list] of Object.entries(m.meshes)) for (const s of list) { s.geometry.computeBoundingBox(); b.union(s.geometry.boundingBox); } return b.max.y; };

window.styleBoard = async key => {
  await loadFonts(); const st = STYLES[key]; setup(st); const W = 1920, H = 1600, [c, q] = sheet(st, W, H);
  text(q, st, st.title, 48, 92, 80, 800); text(q, st, st.note, 50, 138, 34, 500);
  // turnaround
  text(q, st, 'TURNAROUND', 50, 200, 30); const ren = make(st, 'ren'), sr = one(ren);
  [['front', 0], ['three quarter', 40], ['side', 90], ['back', 180]].forEach(([n, az], i) => { card(q, st, 48 + i * 300, 214, 288, 620); view(q, sr, camAt(az, 5.3, [0, .93, 0], 24), 48 + i * 300, 214, 288, 620); text(q, st, n, 192 + i * 300, 822, 26, 500, 'center'); });
  // expressions
  text(q, st, 'EXPRESSIONS', 1272, 200, 30); const e = ren.meta.meta?.headCenter || ren.meta.headCenter || [0, 1.62, 0];
  ['calm', 'focus', 'shout', 'hurt', 'smile', 'fury'].forEach((n, i) => { const x = 1272 + (i % 2) * 300, y = 214 + Math.floor(i / 2) * 208; card(q, st, x, y, 288, 196); ren.look(n); view(q, sr, camAt(12, 1.25 * st.head, [0, e[1] + .0, 0], 22, .02), x, y, 288, 196); text(q, st, n, x + 14, y + 184, 24, 500); });
  // size comparison
  text(q, st, 'SIZE COMPARISON (metres)', 50, 890, 30); const x0 = 48, y0 = 906, w = 1824, h = 540; card(q, st, x0, y0, w, h);
  const who = ['borin', 'sylwen', 'ren', 'alden', 'herald', 'garrok'], scene = new THREE.Scene(), models = who.map((n, i) => { const m = make(st, n); m.group.position.x = (i - 2.5) * 1.25 / 2; scene.add(m.group); return m; }); scene.updateMatrixWorld(true);
  const vh = 2.5, cam = new THREE.OrthographicCamera(-vh * w / h / 2, vh * w / h / 2, vh - .15, -.15, .1, 40); cam.position.set(0, 0, 10);
  q.strokeStyle = st.ink; q.globalAlpha = .25; for (const y of [0, .5, 1, 1.5, 2]) { const py = y0 + h * (vh - .15 - y) / vh; q.beginPath(); q.moveTo(x0, py); q.lineTo(x0 + w, py); q.stroke(); q.globalAlpha = .7; text(q, st, y.toFixed(1), x0 + 8, py - 6, 22, 500); q.globalAlpha = .25; } q.globalAlpha = 1;
  cam.aspect = 0; cam.updateProjectionMatrix = THREE.OrthographicCamera.prototype.updateProjectionMatrix; view(q, scene, cam, x0, y0, w, h);
  who.forEach((n, i) => { const px = x0 + w / 2 + (i - 2.5) * 1.25 * w / (vh * w / h); text(q, st, `${NAMES[n]} · ${height(models[i]).toFixed(2)}`, px, y0 + h + 34, 28, 600, 'center'); });
  // palette
  const pal = ren.meta.pal.map(st.pal), seen = [...new Set(pal.flatMap(p => [p.c, p.s]))].slice(0, 20);
  text(q, st, 'PALETTE (Ren)', 50, 1536, 28); seen.forEach((h2, i) => { q.fillStyle = h2; q.fillRect(250 + i * 80, 1502, 70, 44); text(q, st, h2, 285 + i * 80, 1570, 19, 500, 'center'); });
  return c.toDataURL('image/jpeg', .9);
};


const WHO = ['ren', 'sylwen', 'borin', 'garrok', 'alden', 'herald'];
const flat = (W, H, key) => { const st = STYLES[key]; setup(st); return [st, ...sheet(st, W, H)]; };
window.turnaround = async (key, who) => {
  await loadFonts(); const [st, c, q] = flat(1200, 640, key), m = make(st, who), s = one(m), h = height(m), big = Math.max(1, h / 1.9);
  [0, 40, 90, 180].forEach((az, i) => { view(q, s, camAt(az, (who === 'garrok' || who === 'borin' ? 6.6 : 5.9) * big, [0, .93 * h / 1.93, 0], 24), 6 + i * 298, 10, 294, 590); text(q, st, ['front', 'three quarter', 'side', 'back'][i], 153 + i * 298, 626, 28, 500, 'center'); });
  return c.toDataURL('image/jpeg', .88);
};
window.expressions = async (key, who) => {
  await loadFonts(); const [st, c, q] = flat(1200, 600, key), m = make(st, who), s = one(m), e = m.meta.meta?.headCenter || m.meta.headCenter || [0, 1.62, 0];
  ['calm', 'focus', 'shout', 'hurt', 'smile', 'fury'].forEach((n, i) => { const x = 6 + (i % 3) * 398, y = 6 + Math.floor(i / 3) * 297; card(q, st, x, y, 394, 291); m.look(n); view(q, s, camAt(12, 1.55 * st.head, [0, e[1], 0], 22, .02), x, y, 394, 291); text(q, st, n, x + 12, y + 280, 26, 500); });
  return c.toDataURL('image/jpeg', .88);
};
// one move, played by the real fight rules and photographed 30 times a second
window.clip = async (key, who, move) => {
  await loadFonts(); const st = STYLES[key], W = 360, H = 480; setup(st);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const info = ROSTER[who], other = who === 'alden' ? 'ren' : 'alden', gap = move === 'hit' ? .95 : move === 'walk' ? 4 : 1.6;
  const d = new Duel({ weapon: info.weapon, race: info.race }, { weapon: 'long' }, { gap }), solo = new THREE.Scene(), hidden = new THREE.Scene();
  const actors = d.f.map((f, i) => { const a = ASSETS[i ? other : who]; return new Actor(a, f, i ? hidden : solo, { pal: a.meta.pal.map(st.pal), line: st.line }); });
  actors[0].model.bone.head.scale.setScalar(st.head);
  const dt = 1 / 120, me = d.f[0], tick = () => { d.step(dt); actors.forEach((a, i) => a.update(dt, actors[1 - i])); };
  for (let i = 0; i < 180; i++) tick();
  const frames = [], cam = new THREE.PerspectiveCamera(30, W / H, .05, 60), tall = info.race === 'orc' ? 1.14 : info.race === 'dwarf' ? .86 : 1;
  const shoot = () => {
    const x = me.x, z = me.z, a = 62 * Math.PI / 180, dist = 6.3 * tall * (move === 'dodge' ? 1.12 : 1);
    cam.position.set(x + Math.sin(a) * dist, 1.55, z + Math.cos(a) * dist); cam.lookAt(x, .98 * tall, z); cam.updateMatrixWorld();
    solo.updateMatrixWorld(true); const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, st.bg[0]); gr.addColorStop(1, st.bg[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H); view(g, solo, cam, 0, 0, W, H); frames.push(cv.toDataURL('image/jpeg', .9));
  };
  const rec = (until, max = 4) => { let n = 0; do { shoot(); for (let k = 0; k < 4; k++) tick(); n++; } while (n < max * 30 && !until(n)); };
  let wind = 0;
  if (move === 'idle') rec(n => n >= 60);
  if (move === 'walk') { me.input.mz = 1; for (let i = 0; i < 90; i++) tick(); rec(n => n >= 36); }
  if (move === 'block') { rec(n => n >= 6); me.input.aim = 'left'; me.input.guard = true; rec(n => n >= 24); }
  if (move === 'strike') { me.input.aim = 'left'; me.press('strike'); tick(); wind = Math.round((me.act.wind || 0) * 30); rec(() => me.act.name === 'idle'); rec(n => n >= 6); }
  if (move === 'dodge') { me.input.mz = -1; me.press('dodge'); tick(); me.input.mz = 0; rec(() => me.act.name === 'idle'); rec(n => n >= 6); }
  if (move === 'hit') { d.f[1].input.aim = 'left'; d.f[1].press('strike'); for (let i = 0; i < 240 && me.act.name !== 'hurt'; i++) tick(); if (me.act.name !== 'hurt') throw new Error('no hit ' + who); rec(() => me.act.name === 'idle'); rec(n => n >= 6); }
  actors.forEach(a => a.dispose());
  return { frames, wind, name: info.name };
};
