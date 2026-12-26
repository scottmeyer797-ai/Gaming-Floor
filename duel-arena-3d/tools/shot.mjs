// Developer helper: bundles a page, opens it in a headless browser and saves pictures of it.
import esbuild from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { motion } from './build.mjs';
const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..'), dir = path.join(root, '.shots'); fs.mkdirSync(dir, { recursive: true });
export async function open(entry, { w = 1280, h = 720, html = '<body style="margin:0;background:#222"></body>' } = {}) {
  const r = await esbuild.build({ entryPoints: [path.join(root, entry)], bundle: true, write: false, format: 'iife', loader: { '.bin': 'binary', '.json': 'json', '.mp3': 'binary', '.woff2': 'dataurl', '.css': 'text', '.jpg': 'dataurl' }, logLevel: 'error' });
  const file = path.join(dir, `page-${process.pid}.html`); fs.writeFileSync(file, `<!doctype html><meta charset="utf-8">${html}<script>${motion().replaceAll('</script', '<\\/script')}\n${r.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[' + m.type() + ']', m.text().slice(0, 1200)); }); p.on('pageerror', e => console.log('[pageerror]', e.stack?.slice(0, 900)));
  await p.goto('file://' + file); fs.unlinkSync(file); return { b, p, dir };
}
