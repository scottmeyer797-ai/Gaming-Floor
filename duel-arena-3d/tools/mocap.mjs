// node tools/mocap.mjs <folder with FBX files> <clip list .json> [out.json]
// Turns Mixamo FBX files into small motion data for our own fighters (moves/mocap.json). Neither the FBX files nor the result go into the repository: the licence does not allow passing the animations on.
// node tools/mocap.mjs <folder> --all <out folder> turns every file into motion data.
// Clip list: { "diag": { "file": "great sword slash.fbx", "from": 0.2, "to": 1.6, "hit": 0.7 } }  (seconds in the file; hit = the moment the blade lands, at = when that should happen in our scene, loop = repeat it, blade: false = no sword trail). With no clip list, prints what each file holds.
import fs from 'node:fs'; import path from 'node:path'; import * as THREE from 'three'; import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
globalThis.window ??= globalThis; globalThis.document ??= { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, style: {} }) }; const warn = console.warn; console.warn = () => {};
const FPS = 60, BONES = { root: 'Hips', spine: 'Spine1', chest: 'Spine2', neck: 'Neck', head: 'Head' };
for (const [s, S] of [['L', 'Left'], ['R', 'Right']]) Object.assign(BONES, { ['clav' + s]: S + 'Shoulder', ['arm' + s]: S + 'Arm', ['fore' + s]: S + 'ForeArm', ['hand' + s]: S + 'Hand', ['thigh' + s]: S + 'UpLeg', ['shin' + s]: S + 'Leg', ['foot' + s]: S + 'Foot', ['toe' + s]: S + 'ToeBase' });
export const NAMES = Object.keys(BONES), short = n => n.replace(/^.*mixamorig\d*:?/, '');
export const open = file => { const b = fs.readFileSync(file); return new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ''); };
const find = o => { const m = {}; o.traverse(b => { if (b.isBone || b.type === 'Bone' || /mixamorig/.test(b.name)) m[short(b.name)] ??= b; }); return m; };
// standing with arms out: read from a file that holds a character
export function rest(o) {
  let skin; o.traverse(m => { if (m.isSkinnedMesh) skin ??= m; }); if (!skin) return null; const R = {};
  skin.skeleton.bones.forEach((b, i) => { const p = new THREE.Vector3(), q = new THREE.Quaternion(); skin.skeleton.boneInverses[i].clone().invert().decompose(p, q, new THREE.Vector3()); R[short(b.name)] ??= { p, q }; }); return R;
}
export function bake(o, R, c = {}) {
  const clip = o.animations.reduce((a, b) => b.duration > a.duration ? b : a), mix = new THREE.AnimationMixer(o); mix.clipAction(clip).play(); const B = find(o), from = c.from ?? 0, to = Math.min(c.to ?? clip.duration, clip.duration), n = Math.max(2, Math.round((to - from) * FPS) + 1);
  const h = R.Hips.p.y - (R.LeftToeBase?.p.y ?? 0), q = new THREE.Quaternion(), p = new THREE.Vector3(), rot = [], pos = [], ank = [];
  const w = new THREE.Vector3(); const P = b => { b.getWorldPosition(p); return p; };
  for (let k = 0; k < n; k++) {
    mix.setTime(Math.min(from + k / FPS, clip.duration - 1e-4)); o.updateMatrixWorld(true);
    for (const id of NAMES) { B[BONES[id]].getWorldQuaternion(q).multiply(R[BONES[id]].q.clone().invert()); rot.push(...q.toArray().map(v => Math.round(v * 32000))); }
    w.copy(P(B.Hips)); pos.push(...w.toArray().map(v => +(v / h).toFixed(4))); for (const s of ['Left', 'Right']) ank.push(...P(B[s + 'Foot']).toArray().map(v => +(v / h).toFixed(4))); for (const s of ['Left', 'Right']) ank.push(...P(B[s + 'Hand']).toArray().map(v => +(v / h).toFixed(4)));
  }
  const kid = { armL: 'LeftForeArm', armR: 'RightForeArm', foreL: 'LeftHand', foreR: 'RightHand', thighL: 'LeftLeg', thighR: 'RightLeg', shinL: 'LeftFoot', shinR: 'RightFoot' }, dir = {}; for (const id in kid) dir[id] = R[kid[id]].p.clone().sub(R[BONES[id]].p).normalize().toArray().map(v => +v.toFixed(4)); dir.handL = dir.foreL; dir.handR = dir.foreR;
  return { n, fps: FPS, start: +Math.max(0, (c.at ?? 0) - ((c.hit ?? from) - from)).toFixed(3), loop: !!c.loop, blade: c.blade, ankle: +((R.LeftFoot.p.y - (R.LeftToeBase?.p.y ?? 0)) / h).toFixed(4), dir, rot, pos, ank };
}
if (import.meta.filename === path.resolve(process.argv[1] || '')) {
  const [dir, list, out = path.join(import.meta.dirname, '../moves/mocap.json')] = process.argv.slice(2), files = fs.readdirSync(dir, { recursive: true }).filter(f => /\.fbx$/i.test(f)); let R; const cache = {}, get = f => cache[f] ??= open(path.join(dir, f));
  if (!list) for (const f of files) { const o = get(f), a = o.animations.reduce((a, b) => !a || b.duration > a.duration ? b : a, null); console.log(f, rest(o) ? 'character' : '', a ? a.duration.toFixed(2) + ' s' : 'no motion'); delete cache[f]; }
  else if (list === '--all') {                              // every animation whole, one file each, to choose from later
    for (const f of files) { const o = open(path.join(dir, f)); if ((R = rest(o))) break; } if (!R) throw new Error('No file here holds a character.'); fs.mkdirSync(out, { recursive: true });
    for (const f of files) { const o = open(path.join(dir, f)); if (!o.animations.some(a => a.duration > 0.1)) continue; const id = path.basename(f, path.extname(f)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); try { const c = bake(o, R); fs.writeFileSync(path.join(out, id + '.json'), JSON.stringify({ bones: NAMES, clips: { [id]: c } })); console.log(id, (c.n / c.fps).toFixed(2) + ' s'); } catch (e) { console.log('failed', f, e.message); } }
  }
  else {
    for (const f of files) { R = rest(get(f)); if (R) break; delete cache[f]; } if (!R) throw new Error('No file here holds a character. Download one animation "With Skin".');
    const C = JSON.parse(fs.readFileSync(list)), res = { bones: NAMES, clips: {} }; for (const id in C) { const f = files.find(f => path.basename(f).toLowerCase() === C[id].file.toLowerCase()); if (!f) { console.log('missing', C[id].file); continue; } res.clips[id] = bake(open(path.join(dir, f)), R, C[id]); }
    fs.writeFileSync(out, JSON.stringify(res)); console.log(Object.keys(res.clips).join(' '), (fs.statSync(out).size / 1024 | 0) + ' KB');
  }
}
