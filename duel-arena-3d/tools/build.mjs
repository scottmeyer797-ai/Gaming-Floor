// npm run build -> dist/duel-arena-3d.html: the whole game (code, fighters, fonts) in one file that opens with a double-click.
import esbuild from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const loader = { '.bin': 'binary', '.json': 'json', '.woff2': 'dataurl', '.css': 'text', '.jpg': 'dataurl', '.mp3': 'binary' };
// the notices that three.js and the fonts ask to travel with every copy
const notices = () => { const read = p => fs.readFileSync(path.join(root, 'node_modules', p, 'LICENSE'), 'utf8').trim(), fonts = ['reggae-one', 'yuji-boku', 'saira-extra-condensed'].map(f => read('@fontsource/' + f)); return ['This page contains three.js and three fonts (Reggae One, Yuji Boku, Saira Extra Condensed), the fonts cut down to the characters used here.', 'three.js: ' + read('three'), ...fonts.map(t => t.split('\n')[0]), fonts[0].slice(fonts[0].indexOf('SIL OPEN FONT LICENSE'))].join('\n\n').replace(/-{2,}/g, ''); };
// recorded motion the fight can play (tools/mocap-live.mjs). It may be part of the game but not of a public repository, so it only goes into the --full build
export const motion = () => { const f = path.join(root, 'moves/live.json'); return fs.existsSync(f) ? 'window.MOTION=' + fs.readFileSync(f, 'utf8') + ';' : ''; };
export async function page({ entry = 'src/start.js', minify = true, full = false } = {}) {
  const r = await esbuild.build({ entryPoints: [path.join(root, entry)], bundle: true, write: false, minify, format: 'iife', target: 'es2022', legalComments: 'none', loader, logLevel: 'error' });
  return fs.readFileSync(path.join(root, 'src/index.html'), 'utf8').replace('/*GAME*/', () => (full ? motion() : '') + r.outputFiles[0].text.replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--')).replace('</body>', () => `<!--\n${notices()}\n-->\n</body>`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const full = process.argv.includes('--full'), dir = path.join(root, full ? 'dist/full' : 'dist'); if (full && !motion()) throw new Error('moves/live.json is missing: make it with tools/mocap-live.mjs'); fs.mkdirSync(dir, { recursive: true }); const f = path.join(dir, 'duel-arena-3d.html'), t = await page({ full }); fs.writeFileSync(f, t); console.log(path.relative(process.cwd(), f), (Buffer.byteLength(t) / 1048576).toFixed(2), 'MB'); }
