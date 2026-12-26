// Sculpts every fighter and writes compact mesh files that the game loads.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as fighters from './fighters.mjs'; import * as skins from './skins.mjs';
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/assets'); fs.mkdirSync(out, { recursive: true });
const all = { ...fighters, ...skins }, want = process.argv.slice(2), names = ['ren', 'sylwen', 'borin', 'garrok', 'alden', 'herald', 'crimson', 'brawler', 'courier', 'winter', 'saint', 'umbra', 'nocturne', 'drift', 'gale', 'warden', 'marshal'].filter(n => all[n] && (!want.length || want.includes(n)));
for (const n of names) {
  const t0 = Date.now(), F = all[n](), groups = F.finish(), bufs = [], meta = { name: n, bones: F.bones, chains: F.chains, pal: F.pal, joints: F.J, build: F.B, ...F.meta, groups: {} };
  let off = 0; const put = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - b.length % 4) % 4; bufs.push(b, Buffer.alloc(pad)); const o = off; off += b.length + pad; return o; };
  let tv = 0, tt = 0; const S = 2.6;
  for (const [g, m] of Object.entries(groups)) {
    const nv = m.pos.length / 3; tv += nv; tt += m.idx.length / 3;
    const w = new Uint8Array(m.sw.length); for (let i = 0; i < nv; i++) { let s = 0; for (let k = 1; k < 4; k++) { w[i * 4 + k] = Math.round(m.sw[i * 4 + k] * 255); s += w[i * 4 + k]; } w[i * 4] = 255 - s; }
    meta.groups[g] = { nv, ni: m.idx.length, scale: S, big: nv > 65535,
      pos: put(Int16Array.from(m.pos, v => Math.round(Math.max(-1, Math.min(1, v / S)) * 32767))), nor: put(Int8Array.from(m.nor, v => Math.round(v * 127))), info: put(Uint8Array.from(m.info, v => Math.round(Math.max(0, Math.min(1, v)) * 255))),
      mat: put(Uint8Array.from(m.mat)), si: put(Uint8Array.from(m.si)), sw: put(w), idx: put(nv > 65535 ? Uint32Array.from(m.idx) : Uint16Array.from(m.idx)) };
  }
  fs.writeFileSync(path.join(out, n + '.bin'), Buffer.concat(bufs)); fs.writeFileSync(path.join(out, n + '.json'), JSON.stringify(meta));
  console.log(n.padEnd(8), 'verts', tv, 'tris', tt, 'bones', F.bones.length, 'KB', (off / 1024).toFixed(0), 'sec', ((Date.now() - t0) / 1000).toFixed(1));
  if (process.env.PARTS) for (const p of F.parts) console.log('   ', p.name.padEnd(8), p.m.idx.length / 3);
}
