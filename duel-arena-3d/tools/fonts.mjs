// Cuts the fonts down to the characters the game really uses. Run after adding new Japanese text: node tools/fonts.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import subset from 'subset-font';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, 'src/assets/fonts'), chars = new Set();
const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== 'assets') walk(p); } else if (/\.(js|css|html)$/.test(e.name)) for (const c of fs.readFileSync(p, 'utf8')) if (c.codePointAt(0) > 126) chars.add(c); } };
walk(path.join(root, 'src'));
let latin = ''; for (let i = 32; i < 127; i++) latin += String.fromCharCode(i); latin += '’‘“”·×–…';
const cjk = [...chars].filter(c => c.codePointAt(0) >= 0x3000).join(''), src = f => path.join(root, 'node_modules/@fontsource', f);
const jobs = [
  ['reggae', 'reggae-one/files/reggae-one-japanese-400-normal.woff2', cjk], ['brush', 'yuji-boku/files/yuji-boku-japanese-400-normal.woff2', cjk],
  ...[500, 700, 800].map(w => ['saira' + w, `saira-extra-condensed/files/saira-extra-condensed-latin-${w}-normal.woff2`, latin]),
];
for (const [name, file, text] of jobs) { const b = await subset(fs.readFileSync(src(file)), text || ' ', { targetFormat: 'woff2' }); fs.writeFileSync(path.join(out, name + '.woff2'), b); console.log(name.padEnd(10), text.length, 'characters', (b.length / 1024).toFixed(1), 'KB'); }
