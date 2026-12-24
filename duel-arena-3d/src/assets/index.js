import renBin from './ren.bin'; import renMeta from './ren.json';
const a = (meta, bin) => ({ meta, buf: bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) });
export const ASSETS = { ren: a(renMeta, renBin) };
