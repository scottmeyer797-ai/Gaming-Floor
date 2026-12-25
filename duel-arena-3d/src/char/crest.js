// The sign each fighter wears on the back, which is the side a player looks at the whole duel. Same signs as in play/roster.js.
import * as THREE from 'three';
// at: middle of the sign on the body in the rest pose, size in metres, mat: which colour of the body it is painted on, glow: 0..1
const CREST = {
  ren:    { ch: '旅', at: [-0.152, 0.67], size: 0.27, mat: 3, c: '#f7ead0' },
  sylwen: { ch: '疾', at: [-0.150, 0.67], size: 0.26, mat: 3, c: '#f6e3a6' },
  borin:  { ch: '鋼', at: [0, 0.915], size: 0.27, mat: 3, c: '#3a3550' },
  garrok: { ch: '猛', at: [0, 1.35], size: 0.42, mat: 0, c: '#b3202f' },
  alden:  { ch: '師', at: [0, 1.255], size: 0.30, mat: 3, c: '#e9dfc4' },
  herald: { ch: '魔', at: [0, 0.80], size: 0.60, mat: 6, c: '#e0302c', glow: 0.5 },
};
const made = {};
function brushed(ch) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'); c.font = '236px Brush, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.lineWidth = 7; c.lineJoin = 'round'; c.strokeText(ch, 128, 132); c.fillText(ch, 128, 132);
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
}
export function wearCrest(u, who) {
  const k = CREST[who]; if (!k) return; u.uCrest.value = made[who] ||= brushed(k.ch); u.uCrestBox.value.set(k.at[0], k.at[1], k.size, -0.02); const c = new THREE.Color(k.c); u.uCrestCol.value.set(c.r, c.g, c.b, k.glow || 0); u.uCrestMat.value = k.mat;
}
