// node tools/look.mjs <fighter> [body|head] [expression]
import { open } from './shot.mjs';
const [n = 'ren', mode = 'body', look] = process.argv.slice(2), s = await open('tools/viewer.js', { w: 1500, h: mode === 'head' ? 620 : 760 });
const H = +(process.env.H || 1.8);
const shots = mode === 'head' ? [0, 35, 90, 180].map(az => ({ az, d: 1.35 * H / 1.8, fov: 20, up: 0.02, at: [0, (process.env.HY ? +process.env.HY : 0.915 * H), 0] })) : [10, 55, 180, 235].map(az => ({ az, d: 4.6 * H / 1.8, at: [0, 0.51 * H, 0] }));
console.log('triangles', await s.p.evaluate(([n, a, m, l]) => view(n, a, 1500, m === 'head' ? 620 : 760, 4, { look: l }), [n, shots, mode, look]));
await s.p.screenshot({ path: `${s.dir}/${n}-${mode}.png` }); await s.b.close();
