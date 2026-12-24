// Shared parts of every fighter: skeleton, how the skin follows the bones, hair locks, cloth panels.
import { mesh } from './mesher.mjs';
import { add, mix, sub, norm, cross, dot, len, U, S, I, cone, ell, sphere, box, cut, at, mx, grow } from './sdf.mjs';
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const sst = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const RAD = Math.PI / 180;

export class Figure {
  constructor(name, B) {
    this.name = name; this.B = B; this.bones = []; this.byName = {}; this.parts = []; this.pal = []; this.palNames = {}; this.solids = []; this.chains = [];
    const { hip, spine, chest, neck, head } = B.y, a = B.armAngle ?? 45 * RAD, dir = [Math.sin(a), -Math.cos(a), 0];
    const arm = [B.shoulder, B.y.shoulder, -0.008], elbow = add(arm, dir, B.upper), wrist = add(elbow, norm([dir[0], dir[1], 0.10]), B.fore);
    const fdir = norm(sub(wrist, elbow)), grip = add(wrist, fdir, 0.075 * B.hand);
    const thigh = [B.hipW, hip - 0.03, 0], knee = [B.hipW + 0.012, B.y.knee, 0.012], ankle = [B.hipW + 0.016, B.y.ankle, -0.012], toe = [B.hipW + 0.02, 0.028, 0.105 * B.foot];
    this.J = { hips: [0, hip, 0], spine: [0, spine, 0.002], chest: [0, chest, 0], neck: [0, neck, B.neckZ ?? -0.012], head: [0, head, B.headZ ?? 0.004], arm, elbow, wrist, grip, thigh, knee, ankle, toe, dir, fdir };
    const J = this.J, b = (n, p, q) => this.bone(n, p, q);
    b('hips', null, J.hips); b('spine', 'hips', J.spine); b('chest', 'spine', J.chest); b('neck', 'chest', J.neck); b('head', 'neck', J.head);
    for (const [s, f] of [['L', p => p], ['R', mx]]) {
      b('clav' + s, 'chest', f([0.028, B.y.shoulder + 0.012, 0.008])); b('arm' + s, 'clav' + s, f(arm)); b('fore' + s, 'arm' + s, f(elbow)); b('hand' + s, 'fore' + s, f(wrist));
    }
    for (const [s, f] of [['L', p => p], ['R', mx]]) { b('thigh' + s, 'hips', f(thigh)); b('shin' + s, 'thigh' + s, f(knee)); b('foot' + s, 'shin' + s, f(ankle)); b('toe' + s, 'foot' + s, f(toe)); }
  }
  bone(name, parent, pos) { this.byName[name] = this.bones.length; this.bones.push({ name, parent: parent ? this.byName[parent] : -1, pos: pos.map(v => +v.toFixed(5)) }); return this.byName[name]; }
  mat(name, c, s, o = {}) { this.palNames[name] = this.pal.length; this.pal.push({ name, c, s, ...o }); return this; }
  // a row of springy bones: hair, scarf, coat tails
  chain(name, parent, pts, o = {}) {
    const ids = []; let p = parent;
    for (let i = 0; i < pts.length - 1; i++) { ids.push(this.bone(name + i, p, pts[i])); p = name + i; }
    this.chains.push({ name, bones: ids, end: pts[pts.length - 1], ...o }); return ids;
  }

  // ---- which bones move a point of skin or cloth
  torso(p, o = {}) {
    const { B } = this, y = p[1], id = this.byName, r = new Map();
    const a = sst(B.y.spine - 0.05, B.y.spine + 0.04, y), b = sst(B.y.chest - 0.05, B.y.chest + 0.05, y), c = sst(B.y.neck - 0.02, B.y.neck + 0.03, y), d = sst(B.y.head - 0.02, B.y.head + 0.03, y);
    r.set(id.hips, 1 - a); r.set(id.spine, a * (1 - b)); r.set(id.chest, a * b * (1 - c)); r.set(id.neck, a * b * c * (1 - d)); r.set(id.head, a * b * c * d);
    return r;
  }
  body(o = {}) {
    const { J, B, byName: id } = this, armR = o.armR || 0.14 * (B.thick || 1);
    return p => {
      let r = this.torso(p);
      const s = p[0] >= 0 ? 'L' : 'R', q = [Math.abs(p[0]), p[1], p[2]];
      if (o.arms !== false) {
        const v = sub(q, J.arm), t = dot(v, J.dir), rad = len(sub(v, J.dir.map(k => k * t)));
        const w = sub(q, J.elbow), tf = clamp(dot(w, J.fdir), 0, 0.5), radF = len(sub(w, J.fdir.map(k => k * tf)));
        const near = 1 - sst(armR * 0.62, armR, t > B.upper ? radF : Math.min(rad, tf > 0 ? radF : 9)), on = sst(-0.045, 0.05, t) * near;
        const cl = sst(0.05, B.shoulder * 0.9, q[0]) * sst(B.y.shoulder - 0.16, B.y.shoulder - 0.03, q[1]) * (1 - sst(B.y.neck - 0.01, B.y.neck + 0.03, q[1])) * 0.75;
        if (cl > 0) { const k = cl * (1 - on); for (const [b, w] of r) r.set(b, w * (1 - k)); r.set(id['clav' + s], k * (1 - 0)); }
        if (on > 0) {
          const f = sst(-0.04, 0.04, dot(sub(q, J.elbow), J.fdir)), h = sst(-0.016, 0.014, dot(sub(q, J.wrist), J.fdir));
          for (const [b, w] of r) r.set(b, w * (1 - on));
          r.set(id['arm' + s], on * (1 - f)); r.set(id['fore' + s], on * f * (1 - h)); r.set(id['hand' + s], on * f * h);
        }
      }
      if (o.legs) {
        const l = sst(J.thigh[1] + 0.05, J.thigh[1] - 0.09, p[1]);
        if (l > 0) {
          for (const [b, w] of r) r.set(b, w * (1 - l));
          const k = sst(J.knee[1] + 0.05, J.knee[1] - 0.05, p[1]), a = sst(J.ankle[1] + 0.045, J.ankle[1] - 0.01, p[1]) * (o.foot === false ? 0 : 1), t = sst(J.toe[2] - 0.02, J.toe[2] + 0.02, p[2]);
          const left = sst(-0.03, 0.03, p[0]);
          for (const [S2, share] of [['L', left], ['R', 1 - left]]) if (share > 0) {
            r.set(id['thigh' + S2], l * share * (1 - k)); r.set(id['shin' + S2], l * share * k * (1 - a)); r.set(id['foot' + S2], l * share * k * a * (1 - t)); r.set(id['toe' + S2], l * share * k * a * t);
          }
        }
      }
      return r;
    };
  }
  rigid(name) { const b = this.byName[name]; return () => new Map([[b, 1]]); }
  sided(name) { const l = this.byName[name + 'L'], r = this.byName[name + 'R']; return p => new Map([[p[0] >= 0 ? l : r, 1]]); }

  // ---- parts
  solid(matName, f, lo, hi, h, tris, skin, o = {}) {
    const m = mesh(f, lo, hi, h, { tris, ...o });
    if (!m.idx.length) throw new Error('empty part ' + matName);
    this.parts.push({ mat: this.palNames[matName], m, skin, group: o.group || 'body', face: o.face, name: o.name || matName });
    if (o.shadow !== false) this.solids.push(f);
    return this;
  }
  raw(matName, m, skin, o = {}) { this.parts.push({ mat: this.palNames[matName], m, skin, group: o.group || 'body', name: o.name || matName, raw: true }); return this; }

  finish() {                                    // join everything, bake soft occlusion, pack
    const all = U(...this.solids), groups = {};
    for (const part of this.parts) {
      const g = groups[part.group] ||= { pos: [], nor: [], mat: [], info: [], si: [], sw: [], idx: [] }, base = g.pos.length / 3, { m } = part, n = m.pos.length / 3;
      for (let i = 0; i < n; i++) {
        const p = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], q = [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]];
        let occ = 0; for (const [d, w] of [[0.015, 0.9], [0.04, 0.55], [0.085, 0.35], [0.15, 0.22]]) occ += w * clamp((d - all(p[0] + q[0] * d, p[1] + q[1] * d, p[2] + q[2] * d)) / d, 0, 1);
        const open = part.face ? 1 - 0.25 * clamp(occ / 1.6, 0, 1) : 1 - clamp(occ / 1.6, 0, 1);
        g.pos.push(...p); g.nor.push(...q); g.mat.push(part.mat);
        g.info.push(m.info ? m.info[i * 3] * (0.5 + 0.5 * open) : open, part.face ? sst(0.05, 0.55, q[2]) : m.info ? m.info[i * 3 + 1] : 0, m.info ? m.info[i * 3 + 2] : 0);
        const w = [...part.skin(p, m.uv ? [m.uv[i * 2], m.uv[i * 2 + 1]] : null)].filter(e => e[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = w.reduce((s, e) => s + e[1], 0) || 1;
        for (let k = 0; k < 4; k++) { g.si.push(w[k] ? w[k][0] : 0); g.sw.push(w[k] ? w[k][1] / sum : 0); }
      }
      for (const x of m.idx) g.idx.push(x + base);
    }
    return groups;
  }
}

// ---- hair: one tapered, slightly flattened lock from a root to a tip
let seed = 7; export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; export const reseed = s => { seed = s; };
export function lock(o) {
  const { a, b, c, w, th = 0.42, center, seg = 7, round = 6, fat = 0.75, tip = 1.7 } = o, m = { pos: [], nor: [], idx: [], info: [], uv: [] }, id = rnd();
  const P = t => { const u = 1 - t; return [0, 1, 2].map(i => u * u * a[i] + 2 * u * t * b[i] + t * t * c[i]); };
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, p = P(t), T = norm(sub(P(Math.min(1, t + 0.02)), P(Math.max(0, t - 0.02))));
    let O = sub(p, center); O = norm(sub(O, T.map(k => k * dot(O, T)))); const X = cross(T, O);
    const W = w * Math.max(0.02, (t < 0.3 ? fat + (1 - fat) * Math.sin(t / 0.3 * Math.PI / 2) : 1) * Math.pow(Math.max(0, 1 - Math.pow(t, tip)), 0.85)), H = W * th;
    for (let k = 0; k < round; k++) {
      const q = k / round * 2 * Math.PI, cs = Math.cos(q), sn = Math.sin(q), up = sn > 0 ? 1.25 : 0.55;
      m.pos.push(...[0, 1, 2].map(j => p[j] + X[j] * cs * W * 0.5 + O[j] * sn * H * up)); m.nor.push(...norm([0, 1, 2].map(j => X[j] * cs / 0.5 * th * 0.8 + O[j] * sn + T[j] * 0.15)));
      m.info.push(clamp(0.45 + t * 1.2, 0, 1) * (sn < -0.3 ? 0.55 : 1), cs * 0.5 + 0.5, id); m.uv.push(t, id);
      if (i < seg) { const p0 = i * round + k, p1 = i * round + (k + 1) % round; m.idx.push(p0, p0 + round, p1, p1, p0 + round, p1 + round); }
    }
  }
  const l = seg * round; for (let k = 1; k < round - 1; k++) m.idx.push(l, l + k + 1, l + k);
  return m;
}
export function join(list) {
  const r = { pos: [], nor: [], idx: [], info: [], uv: [] };
  for (const m of list) { const b = r.pos.length / 3; for (const k of ['pos', 'nor', 'info', 'uv']) for (const v of m[k]) r[k].push(v); for (const i of m.idx) r.idx.push(i + b); }
  return r;
}
// ---- cloth: a thin sheet with two faces, described by a function (u,v) -> point, u across, v down
export function sheet(fn, nu, nv, thick, o = {}) {
  const m = { pos: [], nor: [], idx: [], info: [], uv: [] }, e = 1e-3, [u0, u1] = o.u || [0, 1], [v0, v1] = o.v || [0, 1];
  const grid = [];
  for (let s = 0; s < 2; s++) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = u0 + (u1 - u0) * i / nu, v = v0 + (v1 - v0) * j / nv, p = fn(u, v);
    let n = norm(cross(sub(fn(u, v + e), fn(u, v - e)), sub(fn(u + e, v), fn(u - e, v)))); if (o.flip) n = n.map(k => -k);
    const k = s ? -1 : 1, rimU = i === 0 ? -1 : i === nu ? 1 : 0, rimV = j === nv ? 1 : j === 0 ? -1 : 0;
    let nn = n.map(x => x * k);
    if (rimU || rimV) { const du = norm(sub(fn(u + e, v), fn(u - e, v))), dv = norm(sub(fn(u, v + e), fn(u, v - e))); nn = norm([0, 1, 2].map(x => nn[x] + du[x] * rimU * 0.8 + dv[x] * rimV * 0.8)); }
    m.pos.push(...[0, 1, 2].map(x => p[x] + n[x] * (k * thick / 2 + (o.lift || 0)))); m.nor.push(...nn); m.info.push(s ? 0.35 : 1, 0, 0); m.uv.push(u, v);
    grid.push(m.pos.length / 3 - 1);
  }
  const W = nu + 1, off = W * (nv + 1), g = (s, i, j) => s * off + j * W + i;
  const tri = (a, b, c) => { const A = [0, 1, 2].map(x => m.pos[a * 3 + x]), B2 = [0, 1, 2].map(x => m.pos[b * 3 + x]), C = [0, 1, 2].map(x => m.pos[c * 3 + x]); const n = cross(sub(B2, A), sub(C, A)), r = [0, 1, 2].map(x => m.nor[a * 3 + x] + m.nor[b * 3 + x] + m.nor[c * 3 + x]); if (dot(n, r) < 0) m.idx.push(a, c, b); else m.idx.push(a, b, c); };
  for (let s = 0; s < 2; s++) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { tri(g(s, i, j), g(s, i, j + 1), g(s, i + 1, j)); tri(g(s, i + 1, j), g(s, i, j + 1), g(s, i + 1, j + 1)); }
  for (let j = 0; j < nv; j++) for (const i of [0, nu]) { tri(g(0, i, j), g(1, i, j), g(0, i, j + 1)); tri(g(1, i, j), g(1, i, j + 1), g(0, i, j + 1)); }
  for (let i = 0; i < nu; i++) for (const j of [0, nv]) { tri(g(0, i, j), g(1, i, j), g(0, i + 1, j)); tri(g(1, i, j), g(1, i + 1, j), g(0, i + 1, j)); }
  return m;
}
// a fist closed around a handle, modelled at the left grip point and mirrored for the right hand
export function fist(J, s = 1, fat = 1) {
  const A = J.fdir, H = [0, 0, 1], M = norm(cross(A, H)), h2 = norm(cross(M, A)), g = J.grip;
  const P = (a, m, h) => [0, 1, 2].map(i => g[i] + (A[i] * a + M[i] * m + h2[i] * h) * s);
  const r = v => v * s * fat, fingers = [];
  for (let i = 0; i < 4; i++) {
    const h = 0.031 - i * 0.0205, k = [1, 1.05, 1, 0.9][i];
    fingers.push(S(0.006, cone(P(0.010, -0.030, h), P(0.036 * k, -0.010, h * 1.02), r(0.0112), r(0.0106)), cone(P(0.036 * k, -0.010, h * 1.02), P(0.030 * k, 0.020, h), r(0.0106), r(0.0100)), cone(P(0.030 * k, 0.020, h), P(0.004, 0.027, h * 0.97), r(0.0100), r(0.0092))));
  }
  const palm = S(0.018, cone(P(-0.070, -0.008, 0), P(-0.030, -0.020, 0.010), r(0.024), r(0.022)), cone(P(-0.035, -0.022, 0.018), P(0.004, -0.028, 0.024), r(0.017), r(0.0145)), cone(P(-0.035, -0.022, -0.014), P(0.004, -0.028, -0.024), r(0.016), r(0.013)), cone(P(-0.03, -0.022, 0), P(0.004, -0.029, 0), r(0.016), r(0.014)));
  const thumb = S(0.010, cone(P(-0.052, 0.000, 0.022), P(-0.016, 0.022, 0.044), r(0.0155), r(0.0125)), cone(P(-0.016, 0.022, 0.044), P(0.014, 0.036, 0.036), r(0.0125), r(0.0105)));
  return S(0.007, palm, U(...fingers), thumb);
}
