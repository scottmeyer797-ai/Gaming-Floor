import { App } from './main.js';
window.game = new App(); window.game.boot().catch(e => { console.error(e); if (!e.told) trouble(e.stack || e); });

// Open the file with #measure at the end of its address: the computer fights itself in every arena and the frame rate is written on the page.
if (location.hash.startsWith('#measure')) (async () => {
  const g = window.game, wait = ms => new Promise(r => setTimeout(r, ms)), out = []; while (!g.sound || g.mode !== 'title') await wait(200);
  const gl = g.stage.r.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), card = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown'; g.opts.player = 'computer';
  for (const [arena, me, meWeapon, foe, foeWeapon] of [['moon', 'umbra', 'staff', 'crimson', 'bow'], ['moon', 'warden', 'great', 'drift', 'knife'], ['heaven', 'saint', 'shield', 'winter', 'thin'], ['forge', 'brawler', 'great', 'courier', 'long'], ['root', 'umbra', 'staff', 'saint', 'staff']]) {
    g.apply('arena', arena); g.start({ me, meWeapon, foe, foeWeapon }); await wait(5000); const T = []; let last = performance.now(); const end = last + 9000;
    await new Promise(done => { const tick = t => { const n = performance.now(); T.push(n - last); last = n; n < end ? requestAnimationFrame(tick) : done(); }; requestAnimationFrame(tick); });
    T.sort((a, b) => a - b); const avg = T.reduce((a, b) => a + b, 0) / T.length; out.push({ arena, fps: Math.round(1000 / avg), slowest1pct: Math.round(1000 / T[Math.floor(T.length * 0.99)]), quality: g.stage.tier, picture: `${g.stage.W}x${g.stage.H}`, mode: g.mode });
  }
  const pre = document.createElement('pre'); pre.id = 'measured'; pre.style.cssText = 'position:fixed;inset:0;z-index:99;background:#000;color:#fff;padding:20px;font-size:18px'; pre.textContent = JSON.stringify({ card, window: `${innerWidth}x${innerHeight}`, out }, null, 1); document.body.append(pre);
})();
