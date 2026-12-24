// The sculpted fighters, made by tools/bake.mjs
import renBin from './ren.bin'; import renMeta from './ren.json';
import sylwenBin from './sylwen.bin'; import sylwenMeta from './sylwen.json';
import borinBin from './borin.bin'; import borinMeta from './borin.json';
import garrokBin from './garrok.bin'; import garrokMeta from './garrok.json';
import aldenBin from './alden.bin'; import aldenMeta from './alden.json';
import heraldBin from './herald.bin'; import heraldMeta from './herald.json';
const a = (meta, bin) => ({ meta, buf: bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) });
export const ASSETS = { ren: a(renMeta, renBin), sylwen: a(sylwenMeta, sylwenBin), borin: a(borinMeta, borinBin), garrok: a(garrokMeta, garrokBin), alden: a(aldenMeta, aldenBin), herald: a(heraldMeta, heraldBin) };
