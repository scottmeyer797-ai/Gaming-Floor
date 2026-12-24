// node tools/scene.mjs '[{"name":"a","pos":[0,1.7,-4],"at":[0,1.4,4]}]' [options json]
import { open } from './shot.mjs';
const list = JSON.parse(process.argv[2] || '[{"name":"a","pos":[0.6,1.7,-4.5],"at":[0,1.5,4]}]'), o = JSON.parse(process.argv[3] || '{}'), s = await open('tools/scene.js', { w: o.w || 1280, h: o.h || 720 });
if (o.sheet) { await s.p.setViewportSize({ width: 2048, height: 1024 }); await s.p.evaluate(() => { skySheet(); document.querySelector('canvas').style.cssText = 'width:4096px;height:1024px'; }); await s.p.screenshot({ path: `${s.dir}/sheet1.jpg`, type: 'jpeg', quality: 85 }); await s.p.evaluate(() => scrollTo(2048, 0)); await s.p.screenshot({ path: `${s.dir}/sheet2.jpg`, type: 'jpeg', quality: 85 }); }
else { console.log('build ms', await s.p.evaluate(o => build(o), o)); for (const q of list) { console.log(q.name, await s.p.evaluate(q => shoot(q, q.t), q)); await s.p.screenshot({ path: `${s.dir}/${q.name}.jpg`, type: 'jpeg', quality: 88 }); } }
await s.b.close();
