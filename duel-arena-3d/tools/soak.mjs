// node tools/soak.mjs [game|anime]   game: the style and recordings the fight really uses
import {open} from './shot.mjs'; const s=await open('tools/soak.js'); console.log(await s.p.evaluate(v=>soak(v),process.argv[2])); await s.b.close();
