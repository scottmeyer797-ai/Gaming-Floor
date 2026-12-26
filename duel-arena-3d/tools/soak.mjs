// node tools/soak.mjs [anime]
import {open} from './shot.mjs'; const s=await open('tools/soak.js'); console.log(await s.p.evaluate(v=>soak(v),process.argv[2])); await s.b.close();
