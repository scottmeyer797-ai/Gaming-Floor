// node tools/bible.mjs [A|B|C]  -> renders the visual bible (sheets and motion clips) in one look into ../docs/visual_bible/
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { open } from './shot.mjs';
const look = process.argv[2] || 'A', out = path.resolve(import.meta.dirname, '../../docs/visual_bible'), media = path.join(out, 'media'); fs.mkdirSync(media, { recursive: true });
const { b, p } = await open('tools/bible-page.js', { w: 400, h: 300 });
const call = (fn, ...args) => p.evaluate(([f, a]) => window[f](...a), [fn, args]);
const jpg = url => Buffer.from(url.split(',')[1], 'base64');
const save = async (name, fn, ...args) => { fs.writeFileSync(path.join(media, name), jpg(await call(fn, ...args))); console.log(name); };
const WHO = ['ren', 'sylwen', 'borin', 'garrok', 'alden', 'herald'], MOVES = ['idle', 'walk', 'strike', 'block', 'dodge', 'hit'], clips = {};
for (const k of ['A', 'B', 'C']) await save(`look-${k}.jpg`, 'styleBoard', k);
for (const who of WHO) { await save(`${who}-turnaround.jpg`, 'turnaround', look, who); if (who !== 'herald') await save(`${who}-faces.jpg`, 'expressions', look, who); }
for (const who of WHO) for (const move of MOVES) {
  const c = await call('clip', look, who, move), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-'));
  c.frames.forEach((f, i) => fs.writeFileSync(path.join(tmp, `${String(i).padStart(3, '0')}.jpg`), jpg(f)));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(tmp, '%03d.jpg'), '-c:v', 'libx264', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(media, `${who}-${move}.mp4`)]);
  clips[`${who}-${move}`] = { frames: c.frames.length, wind: c.wind }; fs.rmSync(tmp, { recursive: true }); console.log(who, move, c.frames.length);
}
fs.writeFileSync(path.join(out, 'clips.json'), JSON.stringify({ look, clips }));
await b.close();
