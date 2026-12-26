// Paints an anime face for every expression onto one texture. The shader projects it onto the head from the front.
// A second, bolder set (bigger eyes, thicker lines) takes over when the head is small on screen, the way animators simplify a distant face.
import * as THREE from 'three';
const CELL = 768;
export const LOOKS = ['calm', 'focus', 'shout', 'hurt', 'blink', 'smile', 'dead', 'fury'];
export const lookCell = n => { const i = Math.max(0, LOOKS.indexOf(n)); return [i % 4, 1 - Math.floor(i / 4)]; };
const EXPR = {
  calm:  { open: 1.0,  brow: 0.00, by: 0,      mouth: 'line' },
  focus: { open: 0.86, brow: 0.26, by: -0.010, mouth: 'firm' },
  shout: { open: 1.05, brow: 0.34, by: -0.006, mouth: 'shout', pupil: 0.86 },
  hurt:  { open: 0.42, brow: -0.20, by: 0.004, mouth: 'grit', wince: true },
  blink: { open: 0.0,  brow: 0.02, by: 0,      mouth: 'line' },
  smile: { open: 0.92, brow: -0.06, by: 0.010, mouth: 'smile' },
  dead:  { open: 0.0,  brow: -0.12, by: 0.006, mouth: 'open' },
  fury:  { open: 1.0,  brow: 0.40, by: -0.012, mouth: 'grit', pupil: 0.62, glow: true },
};

export function paintFace(s) {
  if (s.hidden) { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; }   // helmets hide the face
  const t = sheet(s, CELL); t.far = sheet(far(s), 256); return t;
}
const far = s => ({ ...s, far: true, eyeW: (s.eyeW ?? 0.098) * 1.20, eyeH: (s.eyeH ?? 0.072) * 1.26, iris: (s.iris ?? 0.056) * 1.20, eyeY: (s.eyeY ?? 0.565) - 0.012, lashW: (s.lashW ?? 0.026) * 1.75, browW: (s.browW ?? 0.020) * 1.4 + 0.008, eye: mixc(s.eye, s.eyeDark, 0.30), eyeLight: mixc(s.eyeLight, s.eye, 0.45), mouthW: (s.mouthW ?? 0.052) * 1.12 });
function sheet(s, CELL) {
  const cv = document.createElement('canvas'); cv.width = CELL * 4; cv.height = CELL * 2;
  const c = cv.getContext('2d');
  LOOKS.forEach((name, i) => {
    c.save(); c.beginPath(); c.rect((i % 4) * CELL, Math.floor(i / 4) * CELL, CELL, CELL); c.clip();
    c.translate((i % 4) * CELL, Math.floor(i / 4) * CELL + CELL); c.scale(CELL, -CELL);      // unit square, y up
    face(c, s, EXPR[name]); c.restore();
  });
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.premultiplyAlpha = false; return t;
}
const mixc = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

function face(c, s, e) {
  c.lineCap = 'round'; c.lineJoin = 'round';
  // keep transparent texels skin-coloured so edges do not turn dark
  c.fillStyle = s.skin; c.globalAlpha = 0.004; c.fillRect(0, 0, 1, 1); c.globalAlpha = 1;
  const blush = (x, y, r, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, s.blush || '#ff7d6e'); g.addColorStop(1, 'rgba(255,125,110,0)'); c.globalAlpha = a; c.fillStyle = g; c.save(); c.translate(x, y); c.scale(1.25, 0.72); c.translate(-x, -y); c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore(); c.globalAlpha = 1; };
  if (s.blushA !== 0) { blush(0.265, 0.44, 0.095, s.blushA ?? 0.30); blush(0.735, 0.44, 0.095, s.blushA ?? 0.30); }
  // nose: one small stroke and a soft shadow; grown faces also get a bridge line, cheek hollows and a shadow under the lip
  if (!s.far) { c.strokeStyle = s.line; c.lineWidth = 0.0065; c.globalAlpha = 0.75; c.beginPath(); c.moveTo(0.508, 0.383); c.quadraticCurveTo(0.499, 0.374, 0.489, 0.380); c.stroke(); c.globalAlpha = 1; }
  if (s.grown && !s.far) {
    c.strokeStyle = s.line; c.globalAlpha = 0.42 * s.grown; c.lineWidth = 0.0055; c.beginPath(); c.moveTo(0.524, 0.560); c.quadraticCurveTo(0.516, 0.47, 0.528, 0.400); c.stroke();
    c.fillStyle = s.line; c.globalAlpha = 0.13 * s.grown; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(0.5 + q * 0.36, 0.46); c.quadraticCurveTo(0.5 + q * 0.27, 0.37, 0.5 + q * 0.17, 0.215); c.quadraticCurveTo(0.5 + q * 0.27, 0.26, 0.5 + q * 0.36, 0.46); c.fill(); }
    c.globalAlpha = 0.16 * s.grown; c.beginPath(); c.ellipse(0.5, 0.222, 0.036, 0.007, 0, 0, 7); c.fill(); c.globalAlpha = 1;
  }
  mouth(c, s, e);
  if (s.scar) { c.strokeStyle = s.scar; c.lineWidth = 0.011; c.beginPath(); c.moveTo(0.735, 0.745); c.quadraticCurveTo(0.700, 0.60, 0.712, 0.415); c.stroke(); }
  if (s.paint) s.paint(c, e);
  for (const side of [-1, 1]) { c.save(); c.translate(0.5 + side * (s.eyeX ?? 0.178), s.eyeY ?? 0.565); c.scale(side, 1); eye(c, s, e, side); c.restore(); }
  for (const side of [-1, 1]) {                             // brows
    c.save(); c.translate(0.5 + side * (s.eyeX ?? 0.178), (s.browY ?? 0.705) + e.by); c.scale(side, 1); c.rotate(e.brow * 0.9 + (s.browTilt || 0));
    const w = s.browW ?? 0.020, l = s.browL ?? 0.098; c.fillStyle = s.brow; c.beginPath(); c.moveTo(-l, -0.008); c.quadraticCurveTo(-l * 0.1, 0.030 + w * 0.6, l * 1.08, -0.004); c.quadraticCurveTo(0, 0.026 - w * 0.6, -l, -0.008 - w * 0.95); c.closePath(); c.fill(); c.restore();
  }
}
function eye(c, s, e, side) {                               // drawn for the +x side; x grows towards the ear
  const a = s.eyeW ?? 0.098, b = s.eyeH ?? 0.072, sl = s.slant ?? 0.10, o = e.open * (s.lid ?? 1), line = s.lash || '#1c1420';
  if (o < 0.08) {                                           // closed: one curved lash line
    c.strokeStyle = line; c.lineWidth = s.far ? 0.032 : 0.017; c.beginPath(); c.moveTo(-a, -0.012); c.quadraticCurveTo(0, -b * 0.62, a * 1.05, 0.006); c.stroke();
    c.lineWidth = 0.011; c.beginPath(); c.moveTo(a * 0.8, -0.012); c.lineTo(a * 1.24, -0.022); c.stroke(); return;
  }
  const top = (x0, dy) => { c.moveTo(-a, -b * 0.22 + dy * 0.4); c.bezierCurveTo(-a * 0.62, b * (0.95 * o) + dy, a * 0.42, b * (1.22 * o) + dy, a * 1.02, b * (0.28 + sl) * o + dy * 0.5); };
  const shape = () => { c.beginPath(); top(0, 0); c.bezierCurveTo(a * 0.82, -b * 0.80 * (0.5 + 0.5 * o), -a * 0.42, -b * 1.02 * (0.5 + 0.5 * o), -a, -b * 0.22); c.closePath(); };
  c.save(); shape(); c.fillStyle = s.white || '#fffaf6'; c.fill(); c.clip();
  const r = s.iris ?? 0.056, ry = r * (s.irisTall ?? 1.22), ix = -0.006 + (s.lookX || 0) * side, iy = b * 0.10, g = c.createLinearGradient(0, iy + ry, 0, iy - ry);
  if (e.glow) { g.addColorStop(0, mixc(s.eye, '#ffffff', 0.35)); g.addColorStop(1, '#ffffff'); } else { g.addColorStop(0, s.eyeDark); g.addColorStop(0.42, s.eye); g.addColorStop(1, s.eyeLight); }
  c.fillStyle = g; c.beginPath(); c.ellipse(ix, iy, r, ry, 0, 0, 7); c.fill();
  c.lineWidth = s.far ? 0.018 : 0.0085; c.strokeStyle = e.glow ? s.eye : mixc(s.eyeDark, '#000000', 0.45); c.stroke();
  if (!e.glow) {
    c.fillStyle = mixc(s.eyeDark, '#000000', 0.6); const pr = r * 0.44 * (e.pupil || 1); c.beginPath(); c.ellipse(ix, iy + 0.004, s.slit ? pr * 0.42 : pr, ry * 0.50 * (e.pupil || 1) * (s.slit ? 1.3 : 1), 0, 0, 7); c.fill();
    c.globalAlpha = 0.55; c.fillStyle = s.eyeLight; c.beginPath(); c.ellipse(ix, iy - ry * 0.55, r * 0.62, ry * 0.26, 0, 0, 7); c.fill(); c.globalAlpha = 1;
  }
  c.globalAlpha = 0.32; c.fillStyle = '#3a2648'; c.beginPath(); top(0, 0); c.lineTo(a * 1.1, b * 0.2 * o); c.bezierCurveTo(a * 0.42, b * (1.22 * o) - 0.030, -a * 0.62, b * 0.95 * o - 0.030, -a, -b * 0.3); c.closePath(); c.fill(); c.globalAlpha = 1;   // shadow of the lid
  if (!e.wince) { c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(ix - 0.019 * side, iy + ry * 0.42, r * 0.30, ry * 0.26, 0.3 * side, 0, 7); c.fill(); c.beginPath(); c.ellipse(ix + 0.022 * side, iy - ry * 0.40, r * 0.14, ry * 0.12, 0, 0, 7); c.fill(); }
  c.restore();
  c.fillStyle = line; c.beginPath(); const lw = s.lashW ?? 0.026;           // heavy upper lash with a wing
  c.moveTo(-a * 1.03, -b * 0.26); c.bezierCurveTo(-a * 0.66, b * 0.98 * o + lw * 0.55, a * 0.42, b * 1.24 * o + lw, a * 1.22, b * (0.42 + sl) * o + lw * 0.35);
  c.lineTo(a * 1.02, b * (0.20 + sl) * o); c.bezierCurveTo(a * 0.40, b * 1.18 * o - lw * 0.12, -a * 0.60, b * 0.90 * o - lw * 0.05, -a * 1.03, -b * 0.26); c.closePath(); c.fill();
  if (s.lashes) for (let i = 0; i < 3; i++) { const x = a * (0.70 + i * 0.17), y = b * (0.86 - i * 0.20) * o + lw * 0.4; c.beginPath(); c.moveTo(x - 0.012, y); c.quadraticCurveTo(x + 0.02, y + 0.010, x + 0.036, y + 0.032 - i * 0.006); c.quadraticCurveTo(x + 0.022, y + 0.002, x + 0.006, y - 0.008); c.fill(); }
  c.strokeStyle = line; c.lineWidth = s.far ? 0.015 : 0.0075; c.globalAlpha = 0.85; c.beginPath(); c.moveTo(a * 0.92, -b * 0.10); c.bezierCurveTo(a * 0.74, -b * 0.82 * (0.5 + 0.5 * o), a * 0.10, -b * 0.98 * (0.5 + 0.5 * o), -a * 0.28, -b * 0.88 * (0.5 + 0.5 * o)); c.stroke(); c.globalAlpha = 1;
  if (!s.far) { c.strokeStyle = s.line; c.lineWidth = 0.0055; c.globalAlpha = 0.7; c.beginPath(); c.moveTo(-a * 0.55, b * 1.02 * o + 0.026); c.quadraticCurveTo(a * 0.30, b * 1.34 * o + 0.034, a * 1.0, b * 0.72 * o + 0.030); c.stroke(); c.globalAlpha = 1; }
}
function mouth(c, s, e) {
  const x = 0.5, y = s.mouthY ?? 0.262, w = s.mouthW ?? 0.052, L = s.line, dark = '#5b1524';
  c.strokeStyle = L; c.lineWidth = s.far ? 0.019 : 0.0095; c.beginPath();
  if (e.mouth === 'line') { c.moveTo(x - w, y); c.quadraticCurveTo(x, y - 0.010, x + w, y + 0.002); c.stroke(); }
  else if (e.mouth === 'firm') { c.moveTo(x - w * 0.9, y - 0.004); c.quadraticCurveTo(x, y + 0.012, x + w * 0.9, y - 0.004); c.stroke(); }
  else if (e.mouth === 'smile') { c.moveTo(x - w * 1.1, y + 0.012); c.quadraticCurveTo(x, y - 0.026, x + w * 1.1, y + 0.014); c.stroke(); }
  else if (e.mouth === 'open') { c.fillStyle = dark; c.ellipse(x, y, w * 0.42, 0.016, 0, 0, 7); c.fill(); c.stroke(); }
  else if (e.mouth === 'shout') {
    const p = new Path2D(); p.moveTo(x - w * 1.15, y + 0.030); p.quadraticCurveTo(x, y + 0.046, x + w * 1.15, y + 0.030); p.quadraticCurveTo(x + w * 0.9, y - 0.072, x, y - 0.076); p.quadraticCurveTo(x - w * 0.9, y - 0.072, x - w * 1.15, y + 0.030); p.closePath();
    c.fillStyle = dark; c.fill(p); c.save(); c.clip(p); c.fillStyle = '#fffdf8'; c.fillRect(x - w * 1.2, y + 0.018, w * 2.4, 0.03); c.fillStyle = '#e8606a'; c.beginPath(); c.ellipse(x, y - 0.072, w * 0.62, 0.030, 0, 0, 7); c.fill(); c.restore(); c.stroke(p);
  } else {                                                  // gritted teeth
    const p = new Path2D(); p.moveTo(x - w * 1.1, y + 0.018); p.quadraticCurveTo(x, y + 0.028, x + w * 1.1, y + 0.018); p.quadraticCurveTo(x + w * 1.0, y - 0.026, x, y - 0.028); p.quadraticCurveTo(x - w, y - 0.026, x - w * 1.1, y + 0.018); p.closePath();
    c.fillStyle = '#fffdf8'; c.fill(p); c.stroke(p); c.lineWidth = 0.005; c.beginPath(); c.moveTo(x - w, y - 0.002); c.lineTo(x + w, y - 0.002); for (let i = -2; i <= 2; i++) { c.moveTo(x + i * w * 0.36, y + 0.020); c.lineTo(x + i * w * 0.36, y - 0.022); } c.stroke();
  }
}

export const FACES = {
  ren:    { eyeW: 0.106, eyeH: 0.082, iris: 0.062, eyeY: 0.552, browY: 0.708, browW: 0.026, mouthY: 0.27, skin: '#ffdcc2', line: '#8c4238', brow: '#1d2338', eye: '#f2a21e', eyeDark: '#7a2d12', eyeLight: '#ffe27a', lash: '#171424' },
  sylwen: { eyeW: 0.108, eyeH: 0.100, iris: 0.066, irisTall: 1.28, eyeY: 0.548, slant: 0.16, lashes: true, lashW: 0.026, browY: 0.735, browW: 0.012, browL: 0.088, mouthY: 0.275, mouthW: 0.036, blushA: 0.36, skin: '#ffe7d8', line: '#a04a4c', brow: '#9a9cc8', eye: '#22b07e', eyeDark: '#0b4a45', eyeLight: '#a8ffd2', lash: '#2a2440' },
  alden:  { eyeW: 0.094, eyeH: 0.058, iris: 0.045, eyeY: 0.555, slant: 0.02, browY: 0.700, browW: 0.034, browTilt: 0.10, mouthY: 0.265, blushA: 0.08, scar: '#b46a62', skin: '#f3c7a6', line: '#8a5046', brow: '#a9aec0', eye: '#5f8f86', eyeDark: '#28413f', eyeLight: '#c5e6d4', lash: '#2b2430',
    paint(c) { c.strokeStyle = '#c98f7c'; c.lineWidth = 0.006; c.globalAlpha = 0.8; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0.5 + s * 0.085, 0.36); c.quadraticCurveTo(0.5 + s * 0.12, 0.31, 0.5 + s * 0.118, 0.265); c.stroke(); c.beginPath(); c.moveTo(0.5 + s * 0.29, 0.575); c.lineTo(0.5 + s * 0.325, 0.590); c.moveTo(0.5 + s * 0.29, 0.555); c.lineTo(0.5 + s * 0.325, 0.550); c.stroke(); } c.globalAlpha = 1; } },
  borin:  { eyeW: 0.086, eyeH: 0.062, iris: 0.047, eyeY: 0.560, eyeX: 0.165, slant: 0.02, browY: 0.68, browW: 0.0, browL: 0.01, mouthY: 0.245, blushA: 0.42, skin: '#f6c09c', line: '#8f4236', brow: '#a8431f', eye: '#3f9fdc', eyeDark: '#173f70', eyeLight: '#b7ecff', lash: '#3a1a1c' },
  garrok: { eyeW: 0.086, eyeH: 0.046, iris: 0.034, eyeY: 0.548, eyeX: 0.172, slant: 0.20, slit: true, lashW: 0.030, browY: 0.640, browW: 0.030, browL: 0.115, browTilt: 0.16, mouthY: 0.262, mouthW: 0.128, blushA: 0, skin: '#86b560', line: '#2c4a34', brow: '#2a3a2a', eye: '#ffd23a', eyeDark: '#8a4a10', eyeLight: '#fff2a0', lash: '#16201a', white: '#f4f0d0',
    paint(c) { for (const s of [-1, 1]) { const g = c.createRadialGradient(0.5 + s * 0.165, 0.55, 0.02, 0.5 + s * 0.165, 0.55, 0.15); g.addColorStop(0, 'rgba(28,48,40,.85)'); g.addColorStop(1, 'rgba(28,48,40,0)'); c.fillStyle = g; c.fillRect(0, 0.3, 1, 0.5); } c.fillStyle = '#b8323a'; c.globalAlpha = 0.92; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0.5 + s * 0.07, 0.50); c.lineTo(0.5 + s * 0.30, 0.475); c.lineTo(0.5 + s * 0.26, 0.445); c.lineTo(0.5 + s * 0.09, 0.465); c.closePath(); c.fill(); c.beginPath(); c.moveTo(0.5 + s * 0.10, 0.44); c.lineTo(0.5 + s * 0.25, 0.415); c.lineTo(0.5 + s * 0.20, 0.390); c.lineTo(0.5 + s * 0.12, 0.410); c.closePath(); c.fill(); } c.beginPath(); c.moveTo(0.475, 0.92); c.lineTo(0.525, 0.92); c.lineTo(0.508, 0.72); c.lineTo(0.492, 0.72); c.closePath(); c.fill(); c.globalAlpha = 1; } },
  herald: { hidden: true, skin: '#2a2036', line: '#120c1c', brow: '#120c1c', eye: '#ff5a3a', eyeDark: '#7a1010', eyeLight: '#ffd0a0' },
  // the skins from Scott's approved paintings
  crimson: { lid: 0.88, eyeW: 0.1, eyeH: 0.088, iris: 0.058, grown: 0.35, irisTall: 1.26, eyeY: 0.548, slant: 0.12, lashes: true, lashW: 0.025, browY: 0.735, browW: 0.012, browL: 0.088, mouthY: 0.275, mouthW: 0.034, blushA: 0.30, skin: '#ffe6d8', line: '#9c4444', brow: '#9c2430', eye: '#f0a040', eyeDark: '#8a3a1c', eyeLight: '#ffe6a8', lash: '#2a1620' },
  brawler: { lid: 0.86, eyeW: 0.088, eyeH: 0.044, iris: 0.034, grown: 1.2, browY: 0.655, eyeY: 0.55, slant: 0.08, browW: 0.034, browL: 0.104, browTilt: 0.16, mouthY: 0.262, mouthW: 0.056, blushA: 0, browW: 0.044, browTilt: 0.20, skin: '#b0754f', line: '#4a2824', brow: '#221c22', eye: '#8a8f98', eyeDark: '#3c3a44', eyeLight: '#e8ecf4', lash: '#1c1418' },
  courier: { lid: 0.86, eyeW: 0.102, eyeH: 0.09, iris: 0.06, grown: 0.2, irisTall: 1.26, eyeY: 0.548, slant: 0.12, lashes: true, lashW: 0.025, browY: 0.735, browW: 0.012, browL: 0.088, mouthY: 0.275, mouthW: 0.034, blushA: 0.30, slant: 0.06, skin: '#ffeadf', line: '#a4586a', brow: '#a49cc8', eye: '#a46be0', eyeDark: '#4c2a8c', eyeLight: '#ecd0ff', lash: '#2c2444' },
  winter: { lid: 0.8, eyeW: 0.102, eyeH: 0.082, iris: 0.055, grown: 0.4, irisTall: 1.26, eyeY: 0.548, slant: 0.12, lashes: true, lashW: 0.025, browY: 0.735, browW: 0.012, browL: 0.088, mouthY: 0.275, mouthW: 0.034, blushA: 0.16, slant: 0.18, skin: '#ffece4', line: '#a0565c', brow: '#a8abc0', eye: '#e02c38', eyeDark: '#6c0c1c', eyeLight: '#ff9c94', lash: '#22202c' },
  saint: { lid: 0.84, eyeW: 0.102, eyeH: 0.086, iris: 0.057, grown: 0.4, irisTall: 1.26, eyeY: 0.548, slant: 0.12, lashes: true, lashW: 0.025, browY: 0.735, browW: 0.012, browL: 0.088, mouthY: 0.275, mouthW: 0.034, blushA: 0.10, blush: '#c0402c', slant: 0.16, skin: '#8a5236', line: '#3c1c1c', brow: '#1c1a28', eye: '#ff8a20', eyeDark: '#a03810', eyeLight: '#ffe08a', lash: '#120e18' },
  umbra: { lid: 0.78, eyeW: 0.098, eyeH: 0.066, iris: 0.05, grown: 0.7, browY: 0.69, browTilt: 0.1, eyeY: 0.552, slant: 0.14, browW: 0.020, mouthY: 0.27, mouthW: 0.046, blushA: 0, slant: 0.20, mouthW: 0.056, skin: '#efd2d4', line: '#5c2c60', brow: '#1a1430', eye: '#d060ff', eyeDark: '#7a28d0', eyeLight: '#ffd8ff', lash: '#140e24', paint(c) { const g = c.createLinearGradient(0, 0.86, 0, 0.40); g.addColorStop(0, 'rgba(58,28,110,.80)'); g.addColorStop(0.55, 'rgba(70,34,130,.42)'); g.addColorStop(1, 'rgba(70,34,130,0)'); c.fillStyle = g; c.fillRect(0, 0.38, 1, 0.62); } },
  nocturne: { lid: 0.8, eyeW: 0.1, eyeH: 0.08, iris: 0.054, grown: 0.4, browTilt: 0.06, irisTall: 1.26, eyeY: 0.548, slant: 0.12, lashes: true, lashW: 0.025, browY: 0.735, browW: 0.012, browL: 0.088, mouthY: 0.275, mouthW: 0.034, blushA: 0, slant: 0.18, skin: '#efd2d4', line: '#5c2c60', brow: '#1a1430', eye: '#d858ff', eyeDark: '#7a28d0', eyeLight: '#ffd8ff', lash: '#140e24', paint(c) { const g = c.createLinearGradient(0, 0.86, 0, 0.40); g.addColorStop(0, 'rgba(58,28,110,.80)'); g.addColorStop(0.55, 'rgba(70,34,130,.42)'); g.addColorStop(1, 'rgba(70,34,130,0)'); c.fillStyle = g; c.fillRect(0, 0.38, 1, 0.62); } },
  drift: { lid: 0.78, eyeW: 0.096, eyeH: 0.06, iris: 0.046, grown: 0.8, browY: 0.682, browTilt: 0.1, eyeY: 0.552, slant: 0.14, browW: 0.020, mouthY: 0.27, mouthW: 0.046, blushA: 0.08, skin: '#ffe2d2', line: '#8c4a4c', brow: '#8c92b0', eye: '#e08a3c', eyeDark: '#7c3418', eyeLight: '#ffdc9c', lash: '#201c2c' },
  gale: { lid: 0.86, eyeW: 0.098, eyeH: 0.066, iris: 0.049, grown: 0.7, browY: 0.688, browTilt: 0.14, eyeY: 0.552, slant: 0.14, browW: 0.020, mouthY: 0.27, mouthW: 0.046, blushA: 0.12, skin: '#ffe2d2', line: '#8c4a4c', brow: '#8c92b0', eye: '#f04838', eyeDark: '#7c1420', eyeLight: '#ffb088', lash: '#1c1a2c' },
  warden: { lid: 0.84, eyeW: 0.09, eyeH: 0.05, iris: 0.038, grown: 1.3, browY: 0.665, eyeY: 0.55, slant: 0.08, browW: 0.034, browL: 0.104, browTilt: 0.16, mouthY: 0.262, mouthW: 0.056, blushA: 0, skin: '#e6b697', line: '#5c2c2c', brow: '#3c161a', eye: '#7c9ab0', eyeDark: '#2c3c50', eyeLight: '#d8ecf8', lash: '#1c1218', paint(c) { c.strokeStyle = '#a8584e'; c.lineWidth = 0.010; c.beginPath(); c.moveTo(0.245, 0.500); c.quadraticCurveTo(0.48, 0.440, 0.660, 0.470); c.stroke(); c.lineWidth = 0.008; c.beginPath(); c.moveTo(0.300, 0.840); c.quadraticCurveTo(0.340, 0.74, 0.330, 0.655); c.stroke(); c.globalAlpha = 0.16; c.fillStyle = '#3a2028'; for (let i = 0; i < 90; i++) { const a = i * 2.4, r = Math.sqrt(i / 90); const x = 0.5 + Math.cos(a) * r * 0.24, y = 0.20 + Math.sin(a) * r * 0.09; if (Math.hypot((x - 0.5) / 0.09, (y - 0.262) / 0.03) > 1) c.fillRect(x, y, 0.006, 0.010); } c.globalAlpha = 1; } },
  marshal: { lid: 0.84, eyeW: 0.09, eyeH: 0.05, iris: 0.038, grown: 1.2, browY: 0.665, eyeY: 0.55, slant: 0.08, browW: 0.034, browL: 0.104, browTilt: 0.16, mouthY: 0.262, mouthW: 0.056, blushA: 0, skin: '#e6b697', line: '#5c2c2c', brow: '#3c161e', eye: '#5c8cc4', eyeDark: '#1c3460', eyeLight: '#cce4ff', lash: '#1c1218', paint(c) { c.strokeStyle = '#a8584e'; c.lineWidth = 0.010; c.beginPath(); c.moveTo(0.245, 0.500); c.quadraticCurveTo(0.48, 0.440, 0.660, 0.470); c.stroke(); c.lineWidth = 0.008; c.beginPath(); c.moveTo(0.300, 0.840); c.quadraticCurveTo(0.340, 0.74, 0.330, 0.655); c.stroke(); c.globalAlpha = 0.16; c.fillStyle = '#3a2028'; for (let i = 0; i < 90; i++) { const a = i * 2.4, r = Math.sqrt(i / 90); const x = 0.5 + Math.cos(a) * r * 0.24, y = 0.20 + Math.sin(a) * r * 0.09; if (Math.hypot((x - 0.5) / 0.09, (y - 0.262) / 0.03) > 1) c.fillRect(x, y, 0.006, 0.010); } c.globalAlpha = 1; } },
};
