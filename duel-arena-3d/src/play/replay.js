// Remembers a whole duel while it is played and shows it again from any camera, at any speed, and saves it as a video file.
// What is kept per picture: every bone, the sword, the faces. What is kept per event: each call to the effects, the sounds and the shouted words.
import * as THREE from 'three';
import { clamp, lerp } from '../game/duel.js';
const LONGEST = 240, V = () => new THREE.Vector3(), a = V(), b = V(), m = V(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qr = new THREE.Quaternion(), m4 = new THREE.Matrix4();
const keep = x => x?.isVector3 || x?.isQuaternion ? x.clone() : x && typeof x === 'object' && !Array.isArray(x) && Object.getPrototypeOf(x) === Object.prototype ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, keep(v)])) : x;
const SKIP = new Set(['constructor', 'put', 'update', 'clear', 'warm']);

export class Recorder {
  constructor() { this.off(); }
  // starts listening to a match. Effects, sounds and words still do what they always did; they are also written down.
  start(match, g) {
    this.stop(); this.match = match; this.frames = []; this.calls = []; this.marks = []; this.time = 0; this.full = false; this.undo = []; let depth = 0;
    const tap = (obj, name, who) => { const own = Object.hasOwn(obj, name), fn = obj[name]; obj[name] = (...args) => { if (!depth && this.match && !this.full) this.calls.push([this.time, who, name, args.map(keep)]); depth++; try { return fn.apply(obj, args); } finally { depth--; } }; this.undo.push(() => { if (own) obj[name] = fn; else delete obj[name]; }); };
    for (const n of Object.getOwnPropertyNames(Object.getPrototypeOf(g.fx))) if (!SKIP.has(n) && typeof g.fx[n] === 'function') tap(g.fx, n, 'fx'); g.fx.trails.forEach((t, i) => { tap(t, 'push', 'trail' + i); }); tap(g.sound, 'play', 'sound'); tap(g.hud, 'word', 'word'); tap(g.hud, 'damage', 'word');
    match.on(e => { if (['hit', 'perfect', 'clash', 'kill', 'laststand', 'disarmed', 'plate', 'kicked'].includes(e.type)) this.marks.push({ t: this.time, type: e.type, by: e.by }); });
  }
  stop() { this.undo?.forEach(f => f()); this.undo = []; }
  off() { this.stop(); this.match = null; this.frames = []; this.calls = []; this.marks = []; this.time = 0; }
  get ready() { return this.frames?.length > 30; }
  // once per picture, after the match has moved
  take(real, S) {
    if (!this.match || this.full) return; this.time += real; if (this.time > LONGEST) { this.full = true; return; }
    const A = this.match.actors.map(x => {
      const M = x.model, R = M.root, B = M.bones, d = new Float32Array(26 + B.length * 7), u = M.u, g = x.sword.group; let i = 0; const p = (...v) => { for (const n of v) d[i++] = n; }, P = v => p(v.x, v.y, v.z), Q = q => p(q.x, q.y, q.z, q.w);
      P(R.position); Q(R.quaternion); P(x.head); P(g.position); Q(g.quaternion); const F = u.uFlash.value; p(g.visible ? 1 : 0, u.uAura.value.w, u.uGlow.value, F.r, F.g, F.b, x.echo?.next || 0, x.f.yaw, 0); for (const o of B) { P(o.position); Q(o.quaternion); }
      let show = 0; Object.values(M.meshes).forEach((l, k) => { if (l[0]?.visible) show |= 1 << k; }); return { d, show, look: M.lookName, props: (x.props || []).map(o => [o.position.clone(), o.quaternion.clone(), o.scale.x, o.visible]) };
    }), fl = S.fx.uFlash.value; this.frames.push({ t: this.time, A, impact: S.fx.uImpact.value, flash: fl.w > 0.01 && !(fl.x > 0.6 && fl.y < 0.3) ? [fl.x, fl.y, fl.z, fl.w] : null });
  }
}

// ---- cameras. Each gets c = { t, p, q, dir, side, gap, far } and fills in pos and look; far > 1 on tall pictures, so that both fighters still fit
const CAM = {
  side: (c, pos, look) => { const d = (3.5 + c.gap * 0.75) * c.far, k = 0.18 * Math.sin(c.t * 0.35); at(pos, c.mid, c.side + k, d, 1.25); look.copy(c.mid).setY(1.02); return 36; },
  low: (c, pos, look) => { const d = (2.7 + c.gap * 0.7) * c.far; at(pos, c.mid, c.side + 0.55 + 0.10 * Math.sin(c.t * 0.4), d, 0.34); look.copy(c.mid).setY(1.18); return 44; },
  over: (c, pos, look) => shoulder(c, pos, look, c.p, c.q, 1), back: (c, pos, look) => shoulder(c, pos, look, c.q, c.p, -1),
  orbit: (c, pos, look) => { const d = (3.4 + c.gap * 0.7) * c.far; at(pos, c.mid, c.side + c.t * 0.42, d, 1.5); look.copy(c.mid).setY(1.0); return 40; },
  high: (c, pos, look) => { at(pos, c.mid, c.side + 0.4 + c.t * 0.12, (3.4 + c.gap * 0.5) * c.far, 4.3); look.copy(c.mid).setY(0.7); return 40; },
  wide: (c, pos, look) => { at(pos, c.mid, c.side + 0.2 + c.t * 0.10, 8.2 * Math.min(1.25, c.far), 1.9); look.copy(c.mid).setY(2.1); return 48; },
  close: (c, pos, look) => { const d = 2.0 * c.far; at(pos, c.mid, c.side + 0.35, d + c.gap * 0.55, 1.35); look.copy(c.mid).setY(1.28); return 38; },
};
const at = (pos, mid, ang, d, y) => { pos.set(mid.x + Math.sin(ang) * d, y, mid.z + Math.cos(ang) * d); const r = Math.hypot(pos.x, pos.z); if (r > 11.7) { pos.x *= 11.7 / r; pos.z *= 11.7 / r; } };
function shoulder(c, pos, look, me, foe, s) { const x = foe.x - me.x, z = foe.z - me.z, l = Math.hypot(x, z) || 1, fx = x / l, fz = z / l, k = Math.sqrt(c.far); pos.set(me.x - fx * 1.75 * k - fz * 0.95 * s, 1.72, me.z - fz * 1.75 * k + fx * 0.95 * s); const r = Math.hypot(pos.x, pos.z); if (r > 11.7) { pos.x *= 11.7 / r; pos.z *= 11.7 / r; } look.set(lerp(me.x, foe.x, 0.8), 1.12, lerp(me.z, foe.z, 0.8)); return 46; }
export const CAMERAS = [['auto', 'Director'], ['orbit', 'Orbit'], ['side', 'Side'], ['low', 'Low'], ['over', 'Shoulder'], ['high', 'High'], ['wide', 'Wide'], ['free', 'Free']];

export class Replay {
  constructor(rec, g) {
    this.r = rec; this.g = g; this.match = rec.match; this.frames = rec.frames; this.calls = rec.calls; this.long = this.frames.at(-1).t; this.from = 0; this.to = this.long; this.t = 0; this.i = 0; this.n = 0; this.speed = 1; this.playing = true; this.camera = 'auto'; this.words = true; this.numbers = true; this.free = { a: 0, h: 1.3, d: 5 }; this.pos = V(); this.look = V(); this.hold = 0;
    const [p, q] = this.frames[0].A.map(x => x.d); this.side = Math.atan2(q[0] - p[0], q[2] - p[2]) + Math.PI / 2; this.plan(); this.seek(0);
  }
  // the director: a new camera every few seconds, never in the middle of a blow, and the last blow from below
  plan() {
    const big = this.r.marks, kill = big.find(x => x.type === 'kill'), end = kill ? kill.t - 1.1 : this.long, turn = ['side', 'over', 'low', 'orbit', 'back', 'close', 'side', 'high']; this.shots = [{ t: 0, cam: 'wide' }]; let t = 2.2, k = 0;
    while (t < end - 1.2) { const hit = big.find(x => Math.abs(x.t - t) < 0.45); if (hit) { t = hit.t + 0.5; continue; } this.shots.push({ t, cam: turn[k++ % turn.length] }); t += 2.6 + (k * 7 % 5) * 0.45; }
    if (kill) this.shots.push({ t: Math.max(end, 0.01), cam: 'low' }, { t: kill.t + 2.4, cam: 'orbit' }); this.killAt = kill?.t ?? null;
  }
  // the best stretch to share: up to n seconds that end shortly after the last blow
  last(n) { this.to = Math.min(this.long, this.killAt === null ? this.long : this.killAt + 4); this.from = Math.max(0, this.to - n); }
  whole() { this.from = 0; this.to = this.long; }
  seek(t) {
    this.t = clamp(t, this.from, this.to); const { fx, hud } = this.g; fx.clear(); hud.clear(); for (const x of this.match.actors) if (x.echo) x.echo.copies.forEach(c => { c.left = 0; c.group.visible = false; }); const back = Math.max(0, this.t - 2); this.i = lower(this.frames, this.t); this.n = this.calls.findIndex(c => c[0] >= back); if (this.n < 0) this.n = this.calls.length;
    for (let s = back; s < this.t;) { const e = Math.min(this.t, s + 1 / 40); this.fire(e, true); fx.update(e - s); s = e; } this.cutTo = true; this.pose(0);
  }
  fire(until, quiet) {
    const { fx, sound, hud } = this.g; while (this.n < this.calls.length && this.calls[this.n][0] < until) { const [, who, name, args] = this.calls[this.n++], c = args.map(keep);   // copies, because some effects change what they are given
      if (who === 'fx') fx[name]?.(...c); else if (who.startsWith('trail')) fx.trails[+who[5]].push(...c); else if (quiet) continue; else if (who === 'word') { if (name === 'damage' ? this.numbers : this.words) hud[name](...c); } else if (who === 'sound') sound.play(c[0], { ...c[1], rate: (c[1]?.rate ?? 1) * (this.speed < 1 ? Math.max(0.55, Math.sqrt(this.speed)) : 1) }); }
  }
  toggle() { if (this.t >= this.to - 0.02 && !this.playing) this.seek(this.from); this.playing = !this.playing; }
  update(real) {
    let dt = this.playing ? real * this.speed : 0; if (this.playing && this.t + dt >= this.to) { dt = this.to - this.t; this.playing = false; this.done?.(); } this.t += dt; this.fire(this.t); this.pose(dt); if (dt > 0) this.g.fx.update(dt); this.dt = dt;
  }
  pose(dt) {
    const F = this.frames; while (this.i < F.length - 2 && F[this.i + 1].t <= this.t) this.i++; while (this.i > 0 && F[this.i].t > this.t) this.i--; const A = F[this.i], B = F[Math.min(this.i + 1, F.length - 1)], k = B.t > A.t ? clamp((this.t - A.t) / (B.t - A.t), 0, 1) : 0;
    this.match.actors.forEach((x, n) => {
      const p = A.A[n].d, q = B.A[n].d, M = x.model, g = x.sword.group; const vec = (o, i) => o.set(lerp(p[i], q[i], k), lerp(p[i + 1], q[i + 1], k), lerp(p[i + 2], q[i + 2], k)), rot = (o, i) => o.copy(qa.set(p[i], p[i + 1], p[i + 2], p[i + 3])).slerp(qb.set(q[i], q[i + 1], q[i + 2], q[i + 3]), k);
      vec(M.root.position, 0); rot(M.root.quaternion, 3); vec(x.head, 7); vec(g.position, 10); rot(g.quaternion, 13); g.visible = p[17] > 0.5; M.u.uAura.value.w = x.sword.u.uAura.value.w = p[18]; M.u.uGlow.value = x.sword.u.uGlow.value = p[19]; M.u.uFlash.value.setRGB(p[20], p[21], p[22]);
      M.bones.forEach((o, i) => { const j = 26 + i * 7; vec(o.position, j); rot(o.quaternion, j + 3); }); M.u.uHeadPos.value.copy(x.head); M.root.updateMatrixWorld(true); M.bone.head.getWorldQuaternion(qr); M.u.uHeadInv.value.setFromMatrix4(m4.makeRotationFromQuaternion(qr.invert())); M.look(A.A[n].look); Object.values(M.meshes).forEach((l, i) => { for (const o of l) o.visible = !!(A.A[n].show >> i & 1); });
      A.A[n].props.forEach(([v, r, s, on], i) => { const o = x.props?.[i]; if (o) { o.position.copy(v); o.quaternion.copy(r); o.scale.setScalar(s); o.visible = on; } });
      if (x.echo) { const fresh = q[23] > p[23] && this.echoAt !== this.i * 2 + n; if (fresh) { this.echoAt = this.i * 2 + n; x.echo.wait = 0; } x.echo.update(dt || 0, fresh); } x.model.u.uFade.value = 1; x.model.hideHead(false);
    }); this.now = A;
  }
  // after pose: puts the camera in place. aspect = width / height of the picture
  shoot(real, eye) {
    const [x, y] = this.match.actors, p = a.copy(x.model.root.position), q = b.copy(y.model.root.position); m.addVectors(p, q).multiplyScalar(0.5); if (this.cutTo || !this.mid) { this.mid = m.clone(); } else this.mid.lerp(m, 1 - Math.exp(-5 * real)); const gap = Math.max(1.4, p.distanceTo(q)), aspect = eye.cam.aspect;
    this.gap = this.cutTo || !this.gap ? gap : lerp(this.gap, gap, 1 - Math.exp(-3 * real)); let name = this.camera, t0 = 0; if (name === 'auto') { const s = this.shots.findLast(s => s.t <= this.t) || this.shots[0]; name = s.cam; t0 = s.t; }
    const key = name + t0; let fresh = this.cutTo || key !== this.shotOf; if (fresh) { this.shotOf = key; const w = Math.atan2(q.x - p.x, q.z - p.z) + Math.PI / 2, best = s => { const g = V(); CAM[name]?.({ t: 0, p, q, mid: this.mid, side: s, gap: this.gap, far: 1 }, g, V()); return Math.hypot(g.x, g.z); }; this.side = name === 'low' || name === 'close' || name === 'side' ? best(w) <= best(w + Math.PI) ? w : w + Math.PI : w; } this.cutTo = false;
    if (name === 'free') { const f = this.free; at(this.pos, this.mid, f.a, f.d, f.h); this.look.copy(this.mid).setY(1.05); eye.cam.fov = 42; }
    else { const P = V(), L = V(), fov = CAM[name]({ t: this.t - t0, p, q, mid: this.mid, side: this.side, gap: this.gap, far: clamp(1.55 / aspect, 1, 1.9) }, P, L); const k = fresh ? 1 : 1 - Math.exp(-8 * real); this.pos.lerp(P, k); this.look.lerp(L, k); eye.cam.fov = fov; this.free.a = Math.atan2(this.pos.x - this.mid.x, this.pos.z - this.mid.z); }
    const c = eye.cam; c.position.copy(this.pos); c.up.set(0, 1, 0); c.lookAt(this.look); c.near = 0.08; c.updateProjectionMatrix(); c.updateMatrixWorld();
    if (name !== 'free' && name !== 'close') {                  // both fighters stay in the picture: aim between them and open the lens as far as needed
      let lo = 9, hi = -9, back = false; for (const x of [p, q]) { const v = V().set(x.x, 1.05, x.z).applyMatrix4(c.matrixWorldInverse); if (v.z > -0.4) back = true; else { const k = v.x / -v.z; lo = Math.min(lo, k); hi = Math.max(hi, k); } }
      if (!back) { const T = Math.tan(c.fov * Math.PI / 360), room = T * aspect, turn = Math.atan((lo + hi) / 2) * clamp(((hi - lo) / 2 + Math.abs(lo + hi) / 2) / room * 2 - 1, 0, 1), half = (hi - lo) / 2 + 0.45 / this.pos.distanceTo(this.mid); this.turn = fresh0(this, key) ? turn : (this.turn || 0) + (turn - (this.turn || 0)) * (1 - Math.exp(-7 * real)); c.rotateY(-this.turn); if (half > room) c.fov = Math.min(74, 2 * Math.atan(half / aspect) * 180 / Math.PI); c.updateProjectionMatrix(); c.updateMatrixWorld(); }
    }
  }
  grade(S, calm) { const x = S.fx, f = this.now; x.uImpact.value = calm ? 0 : f.impact; if (f.flash) x.uFlash.value.set(...f.flash); else x.uFlash.value.w = 0; x.uSpeed.value = x.uZoom.value = 0; x.uSat.value = 1; x.uVignette.value = 0.26; x.uVigCol.value.setRGB(0.10, 0.03, 0.10); x.uTint.value.w = 0; }
}
const fresh0 = (s, key) => { const f = s.turnOf !== key; s.turnOf = key; return f; };
function lower(F, t) { let lo = 0, hi = F.length - 1; while (lo < hi) { const k = (lo + hi + 1) >> 1; if (F[k].t <= t) lo = k; else hi = k - 1; } return lo; }

// ---- video: the picture and the words are laid over each other on one canvas, which the browser films together with the game's sound
const TYPES = ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1.640028,opus', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export class Film {
  static type() { return window.MediaRecorder ? TYPES.find(t => MediaRecorder.isTypeSupported(t)) : null; }
  constructor(view, over, w, h, sound) {
    this.view = view; this.over = over; const c = this.c = document.createElement('canvas'); c.width = w; c.height = h; this.g = c.getContext('2d', { alpha: false }); const s = c.captureStream(60), au = sound?.tap(); if (au) for (const t of au.stream.getAudioTracks()) s.addTrack(t); this.au = au; this.sound = sound; this.parts = [];
    this.type = Film.type(); this.draw(); this.m = new MediaRecorder(s, { mimeType: this.type, videoBitsPerSecond: 24e6, audioBitsPerSecond: 256e3 }); this.m.ondataavailable = e => { if (e.data.size) this.parts.push(e.data); }; this.m.start(1000);
  }
  draw() { const { g, c } = this; g.drawImage(this.view, 0, 0, c.width, c.height); g.drawImage(this.over, 0, 0, c.width, c.height); }
  finish() { return new Promise(ok => { this.m.onstop = () => { this.sound?.untap(this.au); this.m.stream.getTracks().forEach(t => t.stop()); ok(new Blob(this.parts, { type: this.type.split(';')[0] })); }; this.m.stop(); }); }
  get ext() { return this.type.includes('mp4') ? 'mp4' : 'webm'; }
}
