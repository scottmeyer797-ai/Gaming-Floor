// The painted sky: dawn and a white city in the east, the demon lord's land in the west, meeting right above the arena.
// Everything is drawn once with a 2D brush in degrees (x = compass angle, y = height above the horizon), like an anime background sheet.
import * as THREE from 'three';
import { seeded } from '../game/duel.js';
const W = 4096, H = 1024, E0 = -6, E1 = 58;                  // x: -180 west .. -90 north .. 0 east .. 90 south .. 180 west
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), css = (c, a = 1) => `rgba(${c.map(v => Math.round(v)).join(',')},${a})`, sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ramp = (stops, e) => { for (let i = 1; i < stops.length; i++) if (e <= stops[i][0]) return mix(stops[i - 1][1], stops[i][1], (e - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0])); return stops.at(-1)[1]; };
const EAST = [[-6, '#ffe9b8'], [2, '#ffe0a6'], [9, '#ffc79a'], [17, '#f3b3b4'], [28, '#a9bfe6'], [42, '#6f9fe0'], [58, '#4a78c8']].map(([e, c]) => [e, hex(c)]);
const WEST = [[-6, '#ff7a3a'], [2, '#f2482f'], [9, '#c4203a'], [18, '#84143a'], [30, '#4d0f34'], [44, '#2c0c2c'], [58, '#1b0a26']].map(([e, c]) => [e, hex(c)]);
const westness = az => sst(74, 122, Math.abs(az));

export function paintSky() {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), rnd = seeded(77), X = W / 360, Y = H / (E1 - E0);
  for (let i = 0; i < 512; i++) {                            // base colours
    const az = (i + 0.5) / 512 * 360 - 180, w = westness(az), g = c.createLinearGradient(0, H, 0, 0);
    for (let e = E0; e <= E1; e += 4) g.addColorStop((e - E0) / (E1 - E0), css(mix(ramp(EAST, e), ramp(WEST, e), w)));
    c.fillStyle = g; c.fillRect(i * W / 512, 0, W / 512 + 1, H);
  }
  c.setTransform(X, 0, 0, -Y, W / 2, H + E0 * Y);            // from here on: degrees
  const cloud = (cx, cy, w, h, col, o = {}) => {             // one cel-painted cloud: base tone, body, lit tops, then a soft bottom
    const pad = h * 0.6, bw = Math.ceil((w + 2 * pad) * X), bh = Math.ceil((h * 1.5 + pad) * Y), b = document.createElement('canvas'); b.width = bw; b.height = bh; const q = b.getContext('2d'), P = [], base = cy - h * 0.12, lx = o.lx ?? (cx < 0 ? 0.5 : -0.5);
    q.setTransform(X, 0, 0, -Y, -(cx - w / 2 - pad) * X, (cy + h * 1.5) * Y);
    // big lobes first, smaller ones budding from their upper edges, and smaller ones again: a cauliflower outline with nothing floating loose
    const bud = (x, y, r, d) => { P.push([x, y, r, d]); if (d > 1 || r < 0.45) return; const m = d ? 5 : 9; for (let i = 0; i < m; i++) { const an = (-0.12 + 1.24 * (i + rnd() * 0.8) / m) * Math.PI, k = r * (d ? 0.34 + rnd() * 0.20 : 0.36 + rnd() * 0.24); bud(x + Math.cos(an) * r * 0.86, y + Math.sin(an) * r * 0.86, k, d + 1); } };
    const n = o.n || Math.max(4, Math.round(w / h * 3.2)), peak = 0.3 + rnd() * 0.4; for (let i = 0; i < n; i++) { const t = (i + 0.2 + rnd() * 0.6) / n, env = Math.pow(Math.sin(Math.PI * Math.min(1, t / peak * 0.5 + (t > peak ? (t - peak) * (0.5 / (1 - peak) - 0.5 / peak) : 0))), 0.8), r = h * (0.13 + 0.15 * env + 0.05 * rnd()); bud(cx + (t - 0.5) * (w - r), base + env * h * (0.30 + 0.25 * rnd()), r, 0); if (env > 0.6) bud(cx + (t - 0.5) * (w - r) + (rnd() - 0.5) * r, base + env * h * 0.18, r * 1.1, 1); }
    const layer = (dx, dy, k, fill, ok) => { q.fillStyle = fill; for (const [x, y, r, d] of P) if (!ok || ok(y, d, x)) { q.beginPath(); q.arc(x + dx * r, y + dy * r, r * k, 0, 7); q.fill(); } }, up = y => (y - base) / h;
    layer(0, 0, 1, css(hex(col[0]))); q.globalCompositeOperation = 'source-atop'; layer(lx * 0.24, 0.16, 0.93, css(hex(col[1])));
    layer(lx * 0.42, 0.34, 0.76, css(hex(col[2])), y => up(y) > 0.16); if (col[3]) layer(lx * 0.60, 0.48, 0.52, css(hex(col[3])), (y, d, x) => d > 0 && up(y) > 0.34 && Math.sin(x * 0.55 + cx) + Math.sin(y * 0.9 + x * 0.3 + cy) > -0.55);
    if (col[4]) { const g = q.createLinearGradient(0, base - h * 0.2, 0, base + h * 0.36); g.addColorStop(0, css(hex(col[4]), 0.95)); g.addColorStop(1, css(hex(col[4]), 0)); q.fillStyle = g; q.fillRect(cx - w, base - h, w * 2, h * 1.5); }
    q.globalCompositeOperation = 'destination-out'; const g = q.createLinearGradient(0, base - h * 0.16, 0, base + h * (o.melt ?? 0.30)); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = g; q.fillRect(cx - w, base - h, w * 2, h * (1.0 + (o.melt ?? 0.30)));
    for (const s of [0, -360, 360]) { c.save(); c.globalAlpha = o.a ?? 1; c.transform(1, 0, 0, -1, 0, 0); c.drawImage(b, cx - w / 2 - pad + s, -(cy + h * 1.5), w + 2 * pad, h * 1.5 + pad); c.restore(); }
  };
  const wisp = (cx, cy, w, h, fill, a) => { c.globalAlpha = a; c.fillStyle = fill; for (let i = 0; i < 5; i++) { const y = cy + (i - 2) * h * 0.45, l = w * (0.4 + rnd() * 0.6), x = cx + (rnd() - 0.5) * w * 0.4; c.beginPath(); c.moveTo(x - l / 2, y); c.quadraticCurveTo(x, y + h * 0.55, x + l / 2, y + h * 0.1); c.quadraticCurveTo(x, y - h * 0.18, x - l / 2, y); c.fill(); } c.globalAlpha = 1; };
  // high wisps, then rays of storm cloud reaching over from the west
  for (let i = 0; i < 26; i++) { const az = (rnd() - 0.5) * 170; wisp(az, 26 + rnd() * 26, 16 + rnd() * 26, 1.1 + rnd(), '#ffffff', 0.20 + rnd() * 0.28); }
  for (let i = 0; i < 26; i++) { const az = 180 + (rnd() - 0.5) * 150; wisp(az > 180 ? az - 360 : az, 24 + rnd() * 28, 18 + rnd() * 30, 1.6 + rnd() * 1.6, rnd() < 0.4 ? '#b0203c' : '#12061c', 0.24 + rnd() * 0.3); }
  const DAY = ['#c98fae', '#f3c3c0', '#fff1de', '#ffffff', '#ffd9b0'], DAYBLUE = ['#8ea0d2', '#c9cfec', '#fdf4ee', '#ffffff', '#f6c9bd'], STORM = ['#1a0a22', '#3a1130', '#7e1b37', '#e2503c', '#ff5a34'], DARK = ['#12071c', '#281029', '#4b1431', '#8a2036', '#c22f36'], EDGE = ['#4a2750', '#8a4668', '#d88a86', '#ffcfa4', '#d2566a'];
  const far = (list, n, spread, e, w, h, a, o) => { for (let i = 0; i < n; i++) cloud(spread[0] + (spread[1] - spread[0]) * (i + rnd() * 0.9) / n, e[0] + rnd() * (e[1] - e[0]), w[0] + rnd() * (w[1] - w[0]), h[0] + rnd() * (h[1] - h[0]), list, { a, ...o }); };
  far(DAYBLUE, 7, [-78, 78], [15, 25], [16, 30], [6, 10], 0.85); far(DAY, 9, [-84, 84], [6, 11], [22, 40], [9, 17], 1);
  for (const s of [-1, 1]) { cloud(s * 92, 15, 40, 24, EDGE, { lx: -s * 0.5 }); cloud(s * 104, 27, 38, 17, DARK, { lx: -s * 0.4, a: 0.96 }); cloud(s * 84, 7, 32, 12, EDGE, { lx: -s * 0.5 }); cloud(s * 118, 10, 44, 24, STORM, { lx: -s * 0.4 }); }
  for (let i = 0; i < 9; i++) cloud(((128 + i * 13 + rnd() * 6 + 180) % 360) - 180, 23 + rnd() * 13, 34 + rnd() * 20, 13 + rnd() * 9, i % 2 ? DARK : STORM, { lx: 0, a: 0.95 });
  for (let i = 0; i < 7; i++) cloud(((134 + i * 15 + rnd() * 6 + 180) % 360) - 180, 5 + rnd() * 5, 26 + rnd() * 14, 8 + rnd() * 6, STORM, { lx: 0 });
  // mountains
  const range = (a0, a1, hgt, rough, top, shade, foot, lit, fade = 0) => {
    const pts = []; for (let a = a0; a <= a1; a += 0.5) pts.push([a, hgt * (0.55 + 0.28 * Math.sin(a * 0.11 + rough) + 0.20 * Math.sin(a * 0.29 + rough * 2.1) + 0.12 * Math.abs(Math.sin(a * 0.83 + rough)) + (rnd() - 0.5) * 0.05) * (fade > 0 ? sst(0, fade, a - a0) : fade < 0 ? sst(0, -fade, a1 - a) : 1) * sst(118, 92, a0 < -100 && a1 < 120 && a1 > 100 ? Math.abs(a) : 0)]);
    c.beginPath(); c.moveTo(a0, E0); for (const [a, e] of pts) c.lineTo(a, e); c.lineTo(a1, E0); c.closePath(); const g = c.createLinearGradient(0, hgt, 0, -2); g.addColorStop(0, top); g.addColorStop(1, foot); c.fillStyle = g; c.fill();
    c.save(); c.clip(); c.fillStyle = shade; for (let i = 3; i < pts.length - 6; i++) if (pts[i][1] > pts[i - 1][1] && pts[i][1] >= pts[i + 1][1]) { const [x, y] = pts[i], s = lit; c.globalAlpha = 0.55; c.beginPath(); c.moveTo(x, y + 0.2); let yy = y, xx = x; for (let k = 0; k < 6; k++) { yy -= y * 0.16; xx += s * (0.4 + rnd() * 1.3) * (k % 2 ? 0.2 : 1); c.lineTo(xx, yy); } c.lineTo(x + s * 9, E0); c.lineTo(x + s * 11, y * 0.5); c.closePath(); c.fill(); } c.restore(); c.globalAlpha = 1;
  };
  range(-110, 110, 9.5, 1.3, '#a9a6cf', '#8f86bb', '#f6c9b4', 1); range(-104, 104, 6.2, 4.2, '#8f8cba', '#7a6fa6', '#efb9a8', 1);
  for (const s of [-1, 1]) { range(s > 0 ? 88 : -180, s > 0 ? 180 : -88, 11, 2.2 + s, '#3c1230', '#1c0820', '#c93a34', -s, s * 30); range(s > 0 ? 96 : -180, s > 0 ? 180 : -96, 6.5, 5.4 + s, '#250a22', '#12051a', '#8a1f30', -s, s * 24); }
  whiteCity(c, rnd); citadel(c, rnd);
  // haze along the horizon
  for (let i = 0; i < 256; i++) { const az = (i + 0.5) / 256 * 360 - 180, w = westness(az), g = c.createLinearGradient(0, E0, 0, 7), k = mix(hex('#ffe2bd'), hex('#e2402f'), w); g.addColorStop(0, css(k, 0.95)); g.addColorStop(0.45, css(k, 0.55)); g.addColorStop(1, css(k, 0)); c.fillStyle = g; c.fillRect(i / 256 * 360 - 180, E0, 360 / 256, 13); }
  return cv;
}
// the safe side: a cathedral city rising behind the stands
function whiteCity(c, rnd) {
  const lit = '#fff3dc', mid = '#eccfc4', shade = '#b59cc4', roof = ['#7f9bd6', '#5b72b4'], gold = '#ffd77a';
  const tower = (x, w, h, o = {}) => {
    const y0 = -2, cap = o.cap ?? w * 2.0;
    c.fillStyle = mid; c.fillRect(x - w / 2, y0, w, h - y0); c.fillStyle = lit; c.fillRect(x + w * 0.08, y0, w * 0.42, h - y0); c.fillStyle = shade; c.fillRect(x - w / 2, y0, w * 0.26, h - y0);
    c.fillStyle = mid; c.fillRect(x - w * 0.62, h - w * 0.35, w * 1.24, w * 0.35); c.fillStyle = lit; c.fillRect(x, h - w * 0.35, w * 0.62, w * 0.35);
    c.fillStyle = roof[1]; c.beginPath(); c.moveTo(x - w * 0.60, h); c.lineTo(x, h + cap); c.lineTo(x + w * 0.60, h); c.fill(); c.fillStyle = roof[0]; c.beginPath(); c.moveTo(x - w * 0.02, h); c.lineTo(x, h + cap); c.lineTo(x + w * 0.60, h); c.fill();
    c.fillStyle = gold; c.fillRect(x - 0.05, h + cap, 0.1, w * 0.7); c.beginPath(); c.arc(x, h + cap + w * 0.75, 0.13, 0, 7); c.fill();
    c.fillStyle = shade; for (let y = h - w; y > 4; y -= w * 1.15) { c.fillRect(x - w * 0.09, y - w * 0.42, w * 0.16, w * 0.42); c.fillRect(x + w * 0.20, y - w * 0.42, w * 0.13, w * 0.42); }
  };
  const block = (x, w, h) => { c.fillStyle = mid; c.fillRect(x - w / 2, -2, w, h + 2); c.fillStyle = shade; c.fillRect(x - w / 2, -2, w * 0.22, h + 2); c.fillStyle = lit; c.fillRect(x + w * 0.1, -2, w * 0.4, h + 2); c.fillStyle = roof[1]; c.beginPath(); c.moveTo(x - w * 0.56, h); c.lineTo(x - w * 0.3, h + w * 0.28); c.lineTo(x + w * 0.3, h + w * 0.28); c.lineTo(x + w * 0.56, h); c.fill(); c.fillStyle = roof[0]; c.beginPath(); c.moveTo(x, h); c.lineTo(x, h + w * 0.28); c.lineTo(x + w * 0.3, h + w * 0.28); c.lineTo(x + w * 0.56, h); c.fill(); };
  c.globalAlpha = 0.86; for (let i = 0; i < 15; i++) { const x = -44 + i * 6 + rnd() * 3; tower(x, 1.0 + rnd() * 0.8, 9 + rnd() * 6 - Math.abs(x) * 0.08); } c.globalAlpha = 1;
  for (let i = 0; i < 17; i++) block(-38 + i * 4.6 + rnd() * 2, 4 + rnd() * 2, 8 + rnd() * 4.4 - Math.abs(-38 + i * 4.6) * 0.05);
  tower(-17, 2.3, 17.5); tower(-9.5, 2.0, 21); tower(9.5, 2.0, 21); tower(17, 2.3, 17.5); block(0, 15, 16.5); tower(-4.4, 1.7, 23.5); tower(4.4, 1.7, 23.5); tower(0, 3.3, 27, { cap: 8.5 });
  c.fillStyle = shade; c.beginPath(); c.arc(0, 21.6, 1.0, 0, 7); c.fill(); c.fillStyle = gold; c.beginPath(); c.arc(0, 21.6, 0.72, 0, 7); c.fill(); c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(0, 21.6, 0.36, 0, 7); c.fill();
}
// the demon lord's keep, straight west (the picture wraps there, so it is drawn on both edges)
function citadel(c, rnd) {
  const dark = '#14061a', body = '#241026', rim = '#e0393c', glow = '#ffb04a';
  const spire = (x, w, h, lean = 0) => {
    for (const s of [-360, 0]) {
      const X = x + s; c.fillStyle = body; c.beginPath(); c.moveTo(X - w, -4); c.quadraticCurveTo(X - w * 0.34, h * 0.42, X + lean, h); c.quadraticCurveTo(X + w * 0.34, h * 0.42, X + w, -4); c.fill();
      c.fillStyle = dark; c.beginPath(); c.moveTo(X - w * 0.72, -4); c.quadraticCurveTo(X - w * 0.2, h * 0.40, X + lean, h); c.quadraticCurveTo(X + w * 0.12, h * 0.40, X + w * 0.45, -4); c.fill();
      c.strokeStyle = rim; c.lineWidth = 0.13; c.beginPath(); c.moveTo(X + w, -4); c.quadraticCurveTo(X + w * 0.34, h * 0.42, X + lean, h); c.stroke();
      for (let k = 0; k < 3; k++) { const y = h * (0.18 + 0.13 * k); c.fillStyle = dark; c.beginPath(); const q = w * (0.62 - 0.14 * k); c.moveTo(X + q * 0.7, y); c.lineTo(X + q * 1.7, y + w * 0.55); c.lineTo(X + q * 0.55, y + w * 0.35); c.moveTo(X - q * 0.7, y + 0.6); c.lineTo(X - q * 1.7, y + w * 0.6 + 0.6); c.lineTo(X - q * 0.55, y + w * 0.35 + 0.6); c.fill(); }
    }
  };
  for (const s of [-360, 0]) for (const [w, h, col] of [[30, 11, body], [22, 14.5, dark], [13, 19, body]]) { c.fillStyle = col; c.beginPath(); c.moveTo(180 + s - w, -4); c.lineTo(180 + s - w * 0.82, h * 0.72); for (let k = 0; k <= 8; k++) c.lineTo(180 + s + w * (-0.8 + 0.2 * k), h * (k % 2 ? 1 : 0.80) * (1 - 0.10 * Math.abs(k - 4) / 4)); c.lineTo(180 + s + w * 0.86, h * 0.72); c.lineTo(180 + s + w, -4); c.fill(); }
  const S = []; for (let i = 0; i < 22; i++) { const a = -34 + i * 3.2 + rnd() * 2; S.push([180 + a, 1.6 + rnd() * 1.6, 7 + rnd() * 9 - Math.abs(a) * 0.12]); }
  for (const [x, w, h] of S) spire(x, w, h, (rnd() - 0.5) * 1.6);
  spire(166, 3.0, 22, 0.8); spire(194, 3.0, 23, -0.8); spire(172.5, 3.4, 27, 0.6); spire(187.5, 3.4, 26, -0.6); spire(180, 5.4, 37, 0);
  for (const s of [-360, 0]) for (const [x, y, k] of [[180, 14.5, 1], [180, 18, 0.7], [177.6, 9, 0.7], [182.4, 9, 0.7], [172.7, 12, 0.6], [187.3, 11.5, 0.6], [166.2, 9.5, 0.5], [193.8, 10, 0.5]]) { c.fillStyle = '#ff4a2e'; c.beginPath(); c.moveTo(x + s, y + 1.7 * k); c.lineTo(x + s + 0.42 * k, y); c.lineTo(x + s, y - 0.8 * k); c.lineTo(x + s - 0.42 * k, y); c.fill(); c.fillStyle = glow; c.beginPath(); c.moveTo(x + s, y + 1.1 * k); c.lineTo(x + s + 0.2 * k, y); c.lineTo(x + s, y - 0.4 * k); c.lineTo(x + s - 0.2 * k, y); c.fill(); }
}

export const skyUniforms = { uSky: { value: null }, uBolt: { value: new THREE.Vector3(0, 0, 0) }, uZenithE: { value: new THREE.Color('#4470c0') }, uZenithW: { value: new THREE.Color('#1a0a26') } };
export const SKY_GLSL = /* glsl */`
uniform sampler2D uSky; uniform vec3 uZenithE, uZenithW;
vec2 skyUv(vec3 d){ return vec2(atan(d.z, d.x) / 6.2831853 + .5, clamp((degrees(asin(clamp(d.y, -1., 1.))) + 6.) / 64., .002, .998)); }
vec3 skyFar(vec3 d, vec3 tex){ return mix(tex, mix(uZenithE, uZenithW, smoothstep(.45, -.55, d.x)), smoothstep(.62, .84, d.y)); }`;
export function makeSky() {
  const t = new THREE.CanvasTexture(paintSky()); t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; skyUniforms.uSky.value = t;
  const m = new THREE.ShaderMaterial({ depthWrite: false, side: THREE.BackSide, uniforms: skyUniforms, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uBolt; ${SKY_GLSL}
    void main(){
      vec3 d = normalize(vD); vec2 uv = skyUv(d), gx = dFdx(uv), gy = dFdy(uv); gx.x -= floor(gx.x + .5); gy.x -= floor(gy.x + .5); vec3 c = skyFar(d, textureGrad(uSky, uv, gx, gy).rgb); float glow = 0.;
      vec3 sun = normalize(vec3(.905, .33, .30)); float s = dot(d, sun);                        // low morning sun with a hard anime disc
      float disc = smoothstep(.9988, .99895, s), halo = pow(max(s, 0.), 160.) * .38 + pow(max(s, 0.), 14.) * .13;
      c = mix(c, vec3(1., .97, .86), disc); c += vec3(1., .72, .38) * halo; glow += disc * .8 + halo * .06;
      vec3 moon = normalize(vec3(-.90, .345, -.29)); float m = dot(d, moon), ang = acos(clamp(m, -1., 1.));   // black sun over the citadel
      float ring = smoothstep(.112, .100, ang) * smoothstep(.083, .092, ang); c = mix(c, vec3(.05, .0, .05), smoothstep(.092, .088, ang)); c = mix(c, vec3(1., .36, .22), ring); float cor = exp(-max(0., ang - .10) * 11.) * step(.088, ang); c += vec3(.75, .08, .10) * cor * .55; glow += ring * .8 + cor * .10;
      float west = smoothstep(-.1, -.9, d.x); c += vec3(.62, .42, .95) * uBolt.z * west * (.55 + .45 * smoothstep(.35, .0, abs(d.z - uBolt.x))) * smoothstep(-.1, .3, d.y);
      glow += smoothstep(.75, 1., c.r) * smoothstep(.5, .25, c.g) * west * .30;
      gl_FragColor = vec4(c, clamp(glow, 0., 1.));
    }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), m); s.frustumCulled = false; s.renderOrder = 5; return s;
}
