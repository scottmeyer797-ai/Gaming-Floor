// The sculpted fighters, made by tools/bake.mjs
import renBin from './ren.bin'; import renMeta from './ren.json';
import sylwenBin from './sylwen.bin'; import sylwenMeta from './sylwen.json';
import borinBin from './borin.bin'; import borinMeta from './borin.json';
import garrokBin from './garrok.bin'; import garrokMeta from './garrok.json';
import aldenBin from './alden.bin'; import aldenMeta from './alden.json';
import heraldBin from './herald.bin'; import heraldMeta from './herald.json';
import crimsonBin from './crimson.bin'; import crimsonMeta from './crimson.json';
import brawlerBin from './brawler.bin'; import brawlerMeta from './brawler.json';
import courierBin from './courier.bin'; import courierMeta from './courier.json';
import winterBin from './winter.bin'; import winterMeta from './winter.json';
import saintBin from './saint.bin'; import saintMeta from './saint.json';
import umbraBin from './umbra.bin'; import umbraMeta from './umbra.json';
import driftBin from './drift.bin'; import driftMeta from './drift.json';
import wardenBin from './warden.bin'; import wardenMeta from './warden.json';
const a = (meta, bin) => ({ meta, buf: bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) });
export const ASSETS = { ren: a(renMeta, renBin), sylwen: a(sylwenMeta, sylwenBin), borin: a(borinMeta, borinBin), garrok: a(garrokMeta, garrokBin), alden: a(aldenMeta, aldenBin), herald: a(heraldMeta, heraldBin), crimson: a(crimsonMeta, crimsonBin), brawler: a(brawlerMeta, brawlerBin), courier: a(courierMeta, courierBin), winter: a(winterMeta, winterBin), saint: a(saintMeta, saintBin), umbra: a(umbraMeta, umbraBin), drift: a(driftMeta, driftBin), warden: a(wardenMeta, wardenBin) };
