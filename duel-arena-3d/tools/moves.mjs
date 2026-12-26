// node tools/moves.mjs [move ...]  -> builds the move viewer into dist/moves/ and, for each move named, saves a strip of pictures to .shots/
import esbuild from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { loader } from './build.mjs';
const root = path.join(import.meta.dirname, '..'), out = path.join(root, 'dist/moves'); fs.mkdirSync(out, { recursive: true });
await esbuild.build({ entryPoints: [path.join(root, 'moves/scene.js')], bundle: true, minify: true, format: 'iife', target: 'es2022', legalComments: 'none', loader, outfile: path.join(out, 'arena.js'), logLevel: 'error' }); fs.copyFileSync(path.join(root, 'moves/index.html'), path.join(out, 'index.html')); fs.copyFileSync(path.join(root, 'moves/clips.js'), path.join(out, 'clips.js'));
const rec = path.join(root, 'moves/mocap.json'); fs.writeFileSync(path.join(out, 'mocap.js'), fs.existsSync(rec) ? 'window.MOCAP=' + fs.readFileSync(rec, 'utf8') + ';' : '// no recordings\n');
console.log('dist/moves', (fs.statSync(path.join(out, 'arena.js')).size / 1048576).toFixed(1), 'MB'); const names = process.argv.slice(2); if (!names.length) process.exit(0);
const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright'), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), [w, h] = (process.env.SIZE || '1000x640').split('x').map(Number), p = await b.newPage({ viewport: { width: w, height: h } }), dir = path.join(root, '.shots'); fs.mkdirSync(dir, { recursive: true });
p.on('pageerror', e => console.log('[pageerror]', e.stack?.slice(0, 900))); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) console.log(m.text().slice(0, 600)); });
await p.route('**fonts.googleapis.com**', r => r.abort()); await p.addInitScript(() => { window.TEST = { keep: true, auto: false, tier: 5 }; }); await p.goto('file://' + path.join(out, 'index.html')); await p.waitForFunction(() => window.up, null, { timeout: 60000 });
for (const n of names) {
  if (n === 'page') { await p.evaluate(() => { for (let i = 0; i < 48; i++) viewer.frame(1 / 60); }); await p.screenshot({ path: path.join(dir, 'page.jpg'), type: 'jpeg', quality: 88 }); continue; }
  const [id, t0 = 0.5, t1 = 1.3] = n.split(':'), url = await p.evaluate(([id, t0, t1]) => {
    viewer.play(id); const N = 12, W = 400, H = 300, c = document.createElement('canvas'); c.width = W * 4; c.height = H * 3; const g = c.getContext('2d'), real = viewer.stage.render; let k = 0; viewer.stage.render = () => {};
    for (let i = 0; i < 600 && k < N; i++) { const due = viewer.clock + 1 / 60 >= t0 + (t1 - t0) * k / (N - 1); if (due) viewer.stage.render = real; viewer.frame(1 / 60); viewer.stage.render = () => {}; if (due) { const v = document.getElementById('view'), s = Math.min(v.width / W, v.height / H), sw = W * s, sh = H * s; g.drawImage(v, (v.width - sw) / 2, (v.height - sh) / 2, sw, sh, (k % 4) * W, (k / 4 | 0) * H, W, H); k++; } }
    viewer.stage.render = real; return c.toDataURL('image/jpeg', 0.85);
  }, [id, +t0, +t1]); fs.writeFileSync(path.join(dir, `m-${id}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
}
await b.close();
