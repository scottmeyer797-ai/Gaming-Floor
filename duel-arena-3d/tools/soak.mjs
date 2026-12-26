import {open} from './shot.mjs'; const s=await open('tools/soak.js'); console.log(await s.p.evaluate(()=>soak())); await s.b.close();
