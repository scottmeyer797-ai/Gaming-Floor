// All sound is made here from arithmetic: no recordings. Each effect is rendered once into memory, then played back.
import { seeded } from '../game/duel.js';
const TAU = Math.PI * 2, R = seeded(9), noise = () => R() * 2 - 1;
const lowpass = fc => { let y = 0; return (x, sr, f = fc) => { const k = 1 - Math.exp(-TAU * f / sr); return (y += k * (x - y)); }; };
const band = (q = 1) => { let l = 0, b = 0; return (x, f, sr) => { const g = Math.min(0.9, 2 * Math.sin(Math.PI * Math.max(20, Math.min(f, sr / 5)) / sr)); const h = x - l - b / q; b += g * h; l += g * b; return b; }; };
const metal = (f0, dec, bright, o = {}) => (d, sr) => { const ratio = [1, 1.483, 2.093, 2.571, 3.41, 4.12, 5.39, 6.83, 8.9], ph = ratio.map(() => R() * TAU), hp = lowpass(2600), n = d.length; for (let i = 0; i < n; i++) { const t = i / sr; let s = 0; for (let k = 0; k < ratio.length; k++) { const f = f0 * ratio[k]; if (f < sr * 0.45) s += Math.sin(TAU * f * t + ph[k]) * Math.exp(-t / (dec / (1 + k * 0.42))) * Math.pow(bright, k) / (1 + k * 0.2); } const w = noise(), hs = w - hp(w, sr); s = s * 0.30 + hs * Math.exp(-t / 0.018) * 0.9 + Math.sin(TAU * (o.thunk || 190) * t * (1 - t * 1.5)) * Math.exp(-t / 0.035) * (o.body ?? 0.7); d[i] = s * Math.min(1, t * 900); } };
const RECIPES = {
  clang0: [0.9, metal(1480, 0.42, 0.90)], clang1: [0.9, metal(1720, 0.36, 0.93)], clang2: [1.0, metal(1260, 0.46, 0.88)], heavy0: [1.2, metal(760, 0.60, 0.90, { thunk: 95, body: 1.4 })], heavy1: [1.2, metal(890, 0.52, 0.92, { thunk: 105, body: 1.3 })],
  perfect: [2.2, (d, sr) => { const f = [2093, 2093 * 1.004, 4186, 6279, 3136, 9390]; const a = [0.5, 0.4, 0.34, 0.2, 0.26, 0.10], hp = lowpass(3000); for (let i = 0; i < d.length; i++) { const t = i / sr; let s = 0; f.forEach((q, k) => { s += Math.sin(TAU * q * t) * a[k] * Math.exp(-t / (0.75 - k * 0.09)); }); const w = noise(); s += (w - hp(w, sr)) * Math.exp(-t / 0.02) * 0.9 + Math.sin(TAU * 130 * t) * Math.exp(-t / 0.09) * 0.9; d[i] = s * 0.6; } }],
  clash: [1.6, (d, sr) => { metal(980, 0.7, 0.94, { thunk: 80, body: 1.8 })(d, sr); const e = new Float32Array(d.length); metal(1410, 0.5, 0.92)(e, sr); for (let i = 0; i < d.length; i++) d[i] = d[i] * 0.8 + e[i] * 0.7; }],
  plate: [0.9, (d, sr) => { metal(520, 0.22, 0.95, { thunk: 120, body: 1.6 })(d, sr); const b = band(1.2); for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = d[i] * 0.8 + b(noise() * (R() < 0.12 ? 3 : 0.4), 2300, sr) * Math.exp(-t / 0.09) * 0.9; } }],
  whoosh0: [0.26, (d, sr) => sweep(d, sr, 1500, 4200, 0.45, 0.9)], whoosh1: [0.32, (d, sr) => sweep(d, sr, 900, 2900, 0.5, 1)], whoosh2: [0.50, (d, sr) => sweep(d, sr, 260, 1300, 0.55, 1.5)], step0: [0.12, (d, sr) => stepSound(d, sr, 520)], step1: [0.12, (d, sr) => stepSound(d, sr, 610)], step2: [0.13, (d, sr) => stepSound(d, sr, 450)],
  dodge: [0.34, (d, sr) => sweep(d, sr, 500, 1500, 0.35, 0.8)], slide: [0.62, (d, sr) => { const b = band(0.9), g = band(2); for (let i = 0; i < d.length; i++) { const t = i / d.length, w = noise(); d[i] = (b(w, 1700 - 900 * t, sr) + g(w * (R() < 0.2 ? 2 : 0.5), 700, sr) * 0.7) * Math.sin(Math.PI * Math.min(1, t * 4) / 2) * (1 - t) * 0.7; } }],
  slash0: [0.42, (d, sr) => cutSound(d, sr, 1)], slash1: [0.48, (d, sr) => cutSound(d, sr, 0.8)], deep: [0.9, (d, sr) => { cutSound(d, sr, 0.6); for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = d[i] * 0.9 + Math.sin(TAU * (90 * Math.exp(-t * 5) + 36) * t) * Math.exp(-t / 0.22) * 1.2; } }],
  thud: [0.5, (d, sr) => thump(d, sr, 130, 42, 0.11, 0.5)], fall: [0.8, (d, sr) => { thump(d, sr, 95, 34, 0.17, 0.8); const b = lowpass(1400); for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] += b(noise(), sr) * Math.exp(-Math.abs(t - 0.09) / 0.05) * 0.5; } }], punch: [0.26, (d, sr) => thump(d, sr, 210, 70, 0.05, 0.9)],
  heart: [0.62, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr, b = (q, a) => q > 0 ? Math.sin(TAU * (58 - 60 * q) * q) * Math.exp(-q / 0.075) * a : 0; d[i] = b(t, 1.2) + b(t - 0.20, 0.85); } }],
  drop: [1.5, (d, sr) => { let at = 0.0, v = 1; for (let k = 0; k < 7; k++) { const e = new Float32Array(Math.floor(sr * 0.45)); metal(1050 + R() * 500, 0.16, 0.92, { body: 0.8, thunk: 160 })(e, sr); const s = Math.floor(at * sr); for (let i = 0; i < e.length && s + i < d.length; i++) d[s + i] += e[i] * v; at += 0.24 * Math.pow(0.72, k); v *= 0.68; } }],
  gong: [5, (d, sr) => { const f = [98, 146, 197, 262, 311, 415, 523, 688, 920, 1240, 1630], p = f.map(() => R() * TAU); for (let i = 0; i < d.length; i++) { const t = i / sr; let s = 0; f.forEach((q, k) => { const on = 1 - Math.exp(-t * (30 / (1 + k * 0.8))); s += Math.sin(TAU * q * (1 + 0.0012 * Math.sin(TAU * (2 + k * 0.3) * t)) * t + p[k]) * on * Math.exp(-t / (2.6 / (1 + k * 0.22))) / (1 + k * 0.16); }); d[i] = s * 0.24 + noise() * Math.exp(-t / 0.02) * 0.25; } }],
  clack: [0.22, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = (Math.sin(TAU * 1180 * t) * Math.exp(-t / 0.028) + Math.sin(TAU * 2310 * t) * Math.exp(-t / 0.014) * 0.6 + noise() * Math.exp(-t / 0.003) * 0.6) * 0.8; } }],
  tick: [0.06, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sin(TAU * 2100 * t) * Math.exp(-t / 0.008) * 0.5; } }],
  bandage: [0.7, (d, sr) => { const b = band(1.4); for (let i = 0; i < d.length; i++) { const t = i / sr, k = Math.max(0, Math.sin(TAU * 2.9 * t)); d[i] = b(noise() * (R() < 0.3 ? 2 : 0.6), 2500 + 900 * k, sr) * k * k * 0.5; } }],
  aura: [1.8, (d, sr) => { const l = lowpass(900), b = band(1); for (let i = 0; i < d.length; i++) { const t = i / sr, f = 46 + 90 * t, e = Math.min(1, t * 6) * Math.exp(-Math.max(0, t - 0.5) / 0.5); d[i] = (l(((t * f) % 1 - 0.5) * 2 + noise() * 0.5, sr, 300 + 2600 * t) * 0.8 + b(noise(), 300 + 3000 * t, sr) * 0.6) * e; } }],
  thunder: [3.6, (d, sr) => { const l = lowpass(200), m = lowpass(90); let r = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; if (R() < 0.0002) r = 1; r *= 0.9997; const w = noise(); d[i] = (l(w, sr, 90 + 420 * Math.exp(-t * 3)) * 2.4 * (0.4 + r) + m(w, sr) * 3) * Math.min(1, t * 7) * Math.exp(-t / 1.1); } }],
  cheer: [2.8, (d, sr) => voices(d, sr, 34, t => Math.min(1, t * 3.4) * Math.exp(-Math.max(0, t - 0.9) / 0.62), 1.12)], gasp: [1.1, (d, sr) => voices(d, sr, 24, t => Math.min(1, t * 9) * Math.exp(-Math.max(0, t - 0.2) / 0.22), 0.82)],
  crowd: [7, (d, sr) => { voices(d, sr, 26, t => 0.55 + 0.25 * Math.sin(TAU * t * 3 / 7) + 0.2 * Math.sin(TAU * t * 5 / 7 + 1), 0.9, true); const b = band(0.8); for (let i = 0; i < d.length; i++) d[i] = d[i] * 0.55 + b(noise(), 620 + 180 * Math.sin(TAU * i / d.length * 2), sr) * 0.20; seam(d, sr); }],
  wind: [8, (d, sr) => { const b = band(1.6), l = lowpass(500); for (let i = 0; i < d.length; i++) { const t = i / d.length; const f = 380 + 240 * Math.sin(TAU * t) + 130 * Math.sin(TAU * t * 3 + 1); d[i] = b(noise(), f, sr) * (0.35 + 0.2 * Math.sin(TAU * t * 2 + 2)) + l(noise(), sr) * 0.25; } seam(d, sr); }],
  don: [0.9, (d, sr) => { thump(d, sr, 108, 52, 0.26, 0.35); }], donL: [1.2, (d, sr) => thump(d, sr, 78, 36, 0.36, 0.3)], ka: [0.16, (d, sr) => { const b = band(2); for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sin(TAU * 820 * t) * Math.exp(-t / 0.018) * 0.6 + b(noise(), 1900, sr) * Math.exp(-t / 0.02) * 1.1; } }], shime: [0.2, (d, sr) => { const b = band(1.6); for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sin(TAU * 430 * t * (1 - t)) * Math.exp(-t / 0.04) * 0.7 + b(noise(), 2600, sr) * Math.exp(-t / 0.03) * 0.8; } }],
};
function sweep(d, sr, f0, f1, peak, k) { const a = band(1.5), b = band(0.8); for (let i = 0; i < d.length; i++) { const t = i / d.length, e = t < peak ? Math.pow(t / peak, 2.2) : Math.pow((1 - t) / (1 - peak), 1.7), f = f0 + (f1 - f0) * Math.sin(Math.PI * Math.min(1, t / peak * 0.5 + 0.02)); const w = noise(); d[i] = (a(w, f, sr) + b(w, f * 0.5, sr) * 0.5) * e * k * 0.8; } }
function stepSound(d, sr, f) { const l = lowpass(f * 2.4); for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = l(noise(), sr) * Math.exp(-t / 0.022) * 0.9 + Math.sin(TAU * (f * 0.22) * t) * Math.exp(-t / 0.02) * 0.6; } }
function cutSound(d, sr, k) { const a = band(1.3), b = band(0.9); for (let i = 0; i < d.length; i++) { const t = i / sr, w = noise(); d[i] = a(w, (5200 - 9000 * t) * k + 500, sr) * Math.exp(-t / 0.055) * 1.3 + b(noise() * (R() < 0.06 ? 5 : 0.5), 900 * k, sr) * Math.exp(-Math.max(0, t - 0.03) / 0.085) * Math.min(1, t * 60) + Math.sin(TAU * 105 * t) * Math.exp(-t / 0.05) * 0.8; } }
function thump(d, sr, f0, f1, dec, click) { let p = 0; const l = lowpass(900); for (let i = 0; i < d.length; i++) { const t = i / sr; p += TAU * (f1 + (f0 - f1) * Math.exp(-t / 0.035)) / sr; d[i] = Math.sin(p) * Math.exp(-t / dec) * 1.2 + l(noise(), sr) * Math.exp(-t / 0.014) * click * 1.6; } }
function voices(d, sr, n, env, pitch, loop) {                // many throats at once: a rough buzz through two vowel resonances each
  const c = f => 2 * Math.sin(Math.PI * f / sr), n8 = Math.ceil(d.length / 64) + 2, E = new Float32Array(n8); for (let i = 0; i < n8; i++) E[i] = env(i * 64 / sr) * 0.55 / Math.sqrt(n);
  for (let k = 0; k < n; k++) {
    const f = (110 + R() * 190) * pitch, v = 3 + R() * 3, q = R() * TAU, F = [[730, 1090], [570, 860], [660, 1700], [500, 1500]][R() * 4 | 0], w0 = 0.6 + R() * 0.8, s0 = R() * TAU, slow = loop ? Math.round(v) / 7 * 3 : v * 0.4, g1 = c(F[0]), g2 = c(F[1]); let p = R(), l1 = 0, b1 = 0, l2 = 0, b2 = 0, step = 0, g = 0;
    for (let i = 0; i < d.length; i++) {
      if (!(i & 63)) { const t = i / sr; step = f * (1 + 0.035 * Math.sin(TAU * v * t + q)) / sr; g = w0 * (0.6 + 0.4 * Math.sin(TAU * slow * t + s0)) * E[i >> 6]; }
      p += step; if (p > 1) p -= 1; const w = p - 0.5 + noise() * 0.35; b1 += g1 * (w - l1 - b1 * 0.2); l1 += g1 * b1; b2 += g2 * (w - l2 - b2 / 6); l2 += g2 * b2; d[i] += (b1 + b2 * 0.7) * g;
    }
  }
}
function seam(d, sr) { const m = Math.floor(sr * 0.5), n = d.length; for (let i = 0; i < m; i++) { const k = i / m; d[i] = d[i] * k + d[n - m + i] * (1 - k); } for (let i = 0; i < 400; i++) d[n - 1 - i] *= 1; d.loopEnd = (n - m) / sr; }
function pluck(d, sr, f, bright) { const N = Math.max(2, Math.round(sr / f)), buf = new Float32Array(N); for (let i = 0; i < N; i++) buf[i] = noise() * (i < N * 0.5 ? 1 : 0.6); let y = 0; for (let i = 0; i < d.length; i++) { const j = i % N, k = (j + 1) % N; const s = buf[j]; y = bright * s + (1 - bright) * buf[k]; buf[j] = y * 0.9965; const t = i / sr; d[i] = s * Math.min(1, i / 30) * Math.exp(-t / 0.9) * 0.55; } }

export class Sound {
  constructor() { this.on = false; this.muted = false; this.musicOn = true; this.raw = {}; this.b = {}; this.level = 0; this.vol = { master: 0.8, music: 0.5 }; }
  // the arithmetic happens while the game loads, so that the first click does not stutter
  async prepare(rest) {
    let t = performance.now(); for (const [name, [len, fn]] of Object.entries(RECIPES)) {
      const sr = /crowd|cheer|gasp|wind|thunder/.test(name) ? 22050 : 44100, d = new Float32Array(Math.floor(len * sr)), n = d.length, f = Math.min(400, n >> 3); fn(d, sr);
      for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i]); if (!d.loopEnd) for (let i = 0; i < f; i++) d[n - 1 - i] *= i / f;          // rounds off the sharpest peaks, closes the end softly
      this.raw[name] = { d, sr, end: d.loopEnd }; if (rest && performance.now() - t > 30) { await rest(); t = performance.now(); }
    }
  }
  // browsers only allow sound after a click or key press
  start() {
    if (this.on) { this.c.state === 'suspended' && this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; this.on = true; const c = this.c = new C();
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : this.vol.master; const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.16; const lim = c.createWaveShaper(), curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) * 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); } lim.curve = curve; const half = c.createGain(); half.gain.value = 0.5; this.out.connect(comp).connect(half).connect(lim).connect(c.destination);   // squeezes loud moments, never clips
    this.fx = c.createGain(); this.fx.connect(this.out); this.musicLow = c.createBiquadFilter(); this.musicLow.type = 'lowpass'; this.musicLow.frequency.value = 16000; this.music = c.createGain(); this.music.gain.value = this.musicOn ? this.vol.music : 0; this.musicLow.connect(this.music).connect(this.out); this.musicWet = c.createGain(); this.musicWet.gain.value = this.musicOn ? 1 : 0;
    const ir = c.createBuffer(2, c.sampleRate * 1.7, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k), l = lowpass(3800); for (let i = 0; i < d.length; i++) d[i] = l(noise(), c.sampleRate) * Math.pow(1 - i / d.length, 3.2) * (i < 900 ? 0.2 : 1); } this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.55; this.rev.connect(rg).connect(this.out); this.musicWet.connect(this.rev);
    for (const [name, { d, sr, end }] of Object.entries(this.raw)) { const b = this.b[name] = c.createBuffer(1, d.length, sr); b.copyToChannel(d, 0); b.end = end; }
    this.bed('wind', 0.10); this.bed('crowd', 0.10); this.tune = new Music(this); this.tune.set(this.level);
  }
  bed(name, v) { const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = this.b[name]; s.loop = true; s.loopStart = 0; s.loopEnd = this.b[name].end || s.buffer.duration; g.gain.value = v; s.connect(g).connect(this.fx); s.start(); (this.beds ||= {})[name] = g; }
  bedLevel(name, v, t = 0.4) { const g = this.beds?.[name]; if (g) g.gain.setTargetAtTime(v, this.c.currentTime, t); }
  play(name, o = {}) {
    if (!this.on || !this.b) return; const list = this.b[name] ? [name] : Object.keys(this.b).filter(k => k.startsWith(name) && /\d$/.test(k)); if (!list.length) return; const c = this.c, s = c.createBufferSource(), g = c.createGain(), at = c.currentTime + (o.wait || 0); s.buffer = this.b[list[Math.random() * list.length | 0]]; s.playbackRate.value = (o.rate || 1) * (1 + (Math.random() - 0.5) * (o.vary ?? 0.08)); g.gain.value = o.v ?? 0.6; let n = s.connect(g);
    if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, o.pan)); n = g.connect(p); } n.connect(this.fx); if (o.wet !== 0) { const w = c.createGain(); w.gain.value = o.wet ?? 0.22; n.connect(w).connect(this.rev); } s.start(at);
  }
  mute(m = !this.muted) { this.muted = m; if (this.on) this.out.gain.setTargetAtTime(m ? 0 : this.vol.master, this.c.currentTime, 0.03); return m; }
  setMusic(on) { this.musicOn = on; if (this.on) { const t = this.c.currentTime; this.music.gain.setTargetAtTime(on ? this.vol.music : 0, t, 0.1); this.musicWet.gain.setTargetAtTime(on ? 1 : 0, t, 0.1); } }
  muffle(on, t = 0.15) { if (this.on) this.musicLow.frequency.setTargetAtTime(on ? 420 : 16000, this.c.currentTime, t); }
  mood(level) { this.level = level; this.tune?.set(level); }
}
// The battle music: taiko drums, plucked strings and a string pad. It thickens as the fight gets dangerous.
const N = { D2: 73.42, F2: 87.31, G2: 98, A2: 110, Bb1: 58.27, C2: 65.41, D3: 146.8, Eb3: 155.6, F3: 174.6, G3: 196, A3: 220, Bb3: 233.1, C4: 261.6, D4: 293.7, Eb4: 311.1, E4: 329.6, F4: 349.2, G4: 392, A4: 440, Bb4: 466.2, C5: 523.3, D5: 587.3, Eb5: 622.3, F5: 698.5, G5: 784, A5: 880 };
const _ = null, LEAD = [
  ['D5', _, _, 'D5', _, 'D5', 'Eb5', _, 'D5', _, 'Bb4', _, 'A4', _, _, _], ['G4', _, 'A4', _, 'Bb4', _, 'A4', _, 'G4', _, 'Eb4', _, 'D4', _, _, _], ['D5', _, _, 'D5', _, 'F5', 'G5', _, 'F5', _, 'D5', _, 'Bb4', _, _, _], ['C5', _, 'D5', _, 'C5', _, 'Bb4', _, 'A4', _, 'G4', _, 'A4', _, _, _],
  ['A5', _, _, 'G5', _, 'A5', 'G5', _, 'F5', _, 'D5', _, 'Eb5', _, 'D5', _], ['Bb4', _, 'D5', _, 'G5', _, 'F5', _, 'D5', _, _, _, 'Bb4', _, _, _], ['G5', _, 'F5', _, 'D5', _, 'F5', _, 'D5', _, 'C5', _, 'Bb4', _, 'C5', _], ['D5', _, _, _, 'A4', _, _, _, 'D5', _, 'Eb5', 'D5', 'C5', 'Bb4', 'A4', 'G4']];
const CALM = [['D4', _, _, _, _, _, 'A4', _, _, _, _, _, 'Bb4', _, 'A4', _], ['G4', _, _, _, _, _, _, _, 'Eb4', _, _, _, 'D4', _, _, _], ['D4', _, _, _, 'G4', _, _, _, 'A4', _, _, _, _, _, 'C5', _], ['Bb4', _, _, 'A4', _, _, _, _, 'G4', _, _, _, 'A4', _, _, _]];
const CHORDS = [['D2', 'D3', 'F3', 'A3'], ['D2', 'D3', 'F3', 'A3'], ['Bb1', 'D3', 'F3', 'Bb3'], ['C2', 'E4', 'G3', 'C4']], DON = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0], KA = [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1];
class Music {
  constructor(snd) { this.s = snd; this.c = snd.c; this.level = -1; this.step = 0; this.next = this.c.currentTime + 0.1; this.n = {}; for (const k in N) if (N[k] > 140) { const b = this.c.createBuffer(1, this.c.sampleRate * 1.3, this.c.sampleRate); pluck(b.getChannelData(0), this.c.sampleRate, N[k], 0.52); this.n[k] = b; } this.timer = setInterval(() => this.tick(), 60); }
  set(l) { if (l === this.level) return; if (this.level <= 0 || l <= 0) { this.step = 0; } this.level = l; }
  hit(b, t, v, rate = 1, wet = 0.25) { const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; s.connect(g).connect(this.s.musicLow); if (wet) { const w = c.createGain(); w.gain.value = wet * 0.7; g.connect(w).connect(this.s.musicWet); } s.start(t); }
  pad(notes, t, len, v) { const c = this.c, f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(v > 0.05 ? 1900 : 1000, t + len * 0.6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.12); g.gain.setValueAtTime(v, t + len - 0.12); g.gain.linearRampToValueAtTime(0, t + len + 0.1); f.connect(g).connect(this.s.musicLow); for (const n of notes) for (const d of [-7, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = N[n]; o.detune.value = d; o.connect(f); o.start(t); o.stop(t + len + 0.15); } }
  tick() {
    const c = this.c; if (c.state !== 'running' || document.hidden || !this.s.musicOn) { this.next = c.currentTime + 0.1; return; } const L = this.level, bpm = L <= 0 ? 84 : L >= 2 ? 152 : 138, q = 60 / bpm / 4; if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.2) {
      const t = this.next, i = this.step % 16, bar = Math.floor(this.step / 16), b = this.s.b;
      if (L === 0) { const n = CALM[bar % 4][i]; if (n) { this.hit(this.n[n], t, 0.75, 1, 0.8); if (i === 0) this.hit(this.n[n], t + 0.02, 0.36, 0.5, 0.8); } if (i === 0) this.pad(CHORDS[bar % 4], t, q * 16, 0.034); if (i === 0 && bar % 2 === 0) this.hit(b.donL, t, 0.45); }
      else if (L > 0) {
        const four = bar % 4, eight = bar % 8; if (DON[i]) this.hit(i % 8 ? b.don : b.donL, t, i ? 0.42 : 0.62); if (KA[i] && (L > 1 || bar % 2)) this.hit(b.ka, t, 0.13, 1, 0.1); if (i % 4 === 2 || L > 1) this.hit(b.shime, t, i % 4 === 2 ? 0.16 : 0.08, 1, 0.1); if (four === 3 && i > 11) this.hit(b.shime, t, 0.16 + (i - 11) * 0.05, 1.1, 0.2); if (L > 1 && i % 4 === 0) this.hit(b.don, t, 0.4, 0.8);
        if (i === 0) this.pad(CHORDS[four], t, q * 16, L > 1 ? 0.042 : 0.030); const root = CHORDS[four][0]; if ([0, 3, 6, 8, 11, 14].includes(i)) this.hit(this.n[root === 'Bb1' ? 'Bb3' : root === 'C2' ? 'C4' : 'D3'], t, 0.30, root === 'D2' ? 0.5 : 0.25, 0.1);
        if (bar >= 2) { const n = LEAD[eight][i]; if (n) { this.hit(this.n[n], t, 0.40, 1, 0.5); if (L > 1) this.hit(this.n[n], t, 0.18, 2, 0.5); } }
      }
      this.step++; this.next += q;
    }
  }
}
