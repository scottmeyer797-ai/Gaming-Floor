// node tools/strip.mjs <file.json>   (or JSON on the command line)
import fs from 'node:fs'; import { open } from './shot.mjs';
const arg = process.argv[2], o = JSON.parse(arg.startsWith('{') ? arg : fs.readFileSync(arg)), s = await open('tools/strip.js', { w: o.w || 1500, h: o.h || 760 });
await s.p.evaluate(o => strip(o), o); await s.p.screenshot({ path: `${s.dir}/${o.name || 'strip'}.png` }); await s.b.close();
