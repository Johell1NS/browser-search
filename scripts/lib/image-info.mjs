// Format, width and height of an image, read from its first bytes: the name in the address and the type given by the
// server are often wrong, and a block page can answer in place of the picture. No package is needed.

const EXT = { jpeg: 'jpg', tiff: 'tif' };
const HEIF_BRANDS = { avif: 'avif', avis: 'avif', heic: 'heic', heix: 'heic', heim: 'heic', heis: 'heic', hevc: 'heic', mif1: 'heic', msf1: 'heic' };
const BMP_HEADERS = [12, 40, 52, 56, 108, 124];

const ascii = (b, from, to) => b.toString('latin1', from, to);

// The start of an SVG after the XML declaration, the comments and the doctype. An HTML page can contain an <svg>,
// but does not begin with one.
function svgTag(b) {
  const text = b.toString('utf8').replace(/^\uFEFF/, '').replace(/^(?:\s+|<\?[^]*?\?>|<!--[^]*?-->|<!DOCTYPE\s+svg(?:[^>[]|\[[^\]]*\])*>)*/i, '');
  return /^<(?:\w+:)?svg(?=[\s>])(?:[^>"']|"[^"]*"|'[^']*')*>/i.exec(text)?.[0] ?? null;
}

/** The format of an image from its first bytes (32 are enough, an SVG needs its whole beginning), or null. */
export function imageFormat(b) {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.length < 16) return null;
  if (b.readUInt32BE(0) === 0x89504e47 && b.readUInt32BE(4) === 0x0d0a1a0a) return 'png';
  if (/^GIF8[79]a/.test(ascii(b, 0, 6))) return 'gif';
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP') return 'webp';
  if (ascii(b, 4, 8) === 'ftyp') return HEIF_BRANDS[ascii(b, 8, 12)] || null;
  if (ascii(b, 0, 2) === 'BM' && b.length >= 26 && BMP_HEADERS.includes(b.readUInt32LE(14))) return 'bmp';
  if (['II*\0', 'MM\0*'].includes(ascii(b, 0, 4))) return 'tiff';
  if (b.readUInt32LE(0) === 0x00010000 && b.readUInt16LE(4) > 0) return 'ico';
  return svgTag(b) ? 'svg' : null;
}

const SIZE = {
  jpeg(b) {
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1];
      if (marker === 0xff) { i++; continue; }
      // C0-CF are the frames, apart from the tables C4, C8 and CC.
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8) ? 2 : 2 + b.readUInt16BE(i + 2);
    }
    return null;
  },
  png: (b) => [b.readUInt32BE(16), b.readUInt32BE(20)],
  gif: (b) => [b.readUInt16LE(6), b.readUInt16LE(8)],
  webp(b) {
    const chunk = ascii(b, 12, 16);
    if (chunk === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (chunk === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
    if (chunk !== 'VP8L') return null;
    const bits = b.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
  },
  // The size of the picture is the largest one: a big image is made of tiles, each with its own.
  avif(b) {
    let best = null;
    const head = b.subarray(0, 65536);
    for (let i = head.indexOf('ispe'); i >= 0 && i + 16 <= head.length; i = head.indexOf('ispe', i + 4)) {
      const size = [head.readUInt32BE(i + 8), head.readUInt32BE(i + 12)];
      if (!best || size[0] * size[1] > best[0] * best[1]) best = size;
    }
    return best;
  },
  bmp: (b) => (b.readUInt32LE(14) === 12 ? [b.readUInt16LE(18), b.readUInt16LE(20)] : [b.readInt32LE(18), Math.abs(b.readInt32LE(22))]),
  tiff(b) {
    const le = b[0] === 0x49;
    const u16 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
    const u32 = (o) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
    const dir = u32(4);
    const tags = {};
    for (let i = 0; i < u16(dir); i++) {
      const at = dir + 2 + i * 12;
      tags[u16(at)] = u16(at + 2) === 3 ? u16(at + 8) : u32(at + 8);
    }
    return [tags[256], tags[257]];
  },
  ico(b) {
    const sizes = Array.from({ length: b.readUInt16LE(4) }, (_, i) => [b[6 + i * 16] || 256, b[7 + i * 16] || 256]);
    return sizes.sort((a, c) => c[0] * c[1] - a[0] * a[1])[0];
  },
  svg(b) {
    const tag = svgTag(b);
    const attr = (name) => new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(tag)?.[1].trim();
    const px = (v) => (/^\d*\.?\d+(px)?$/i.test(v || '') ? Math.round(parseFloat(v)) : null);
    const own = [px(attr('width')), px(attr('height'))];
    if (own[0] && own[1]) return own;
    const box = (attr('viewBox') || '').split(/[\s,]+/).map(Number);
    return box.length === 4 ? [Math.round(box[2]), Math.round(box[3])] : null;
  },
};
SIZE.heic = SIZE.avif;

/** { format, ext, width, height }; without width and height when they cannot be read. null: not an image. */
export function imageInfo(b) {
  const format = imageFormat(b);
  if (!format) return null;
  let size = null;
  try { size = SIZE[format](b); } catch { /* the file ends before its size */ }
  const known = size?.length === 2 && size.every((n) => Number.isInteger(n) && n > 0);
  return { format, ext: EXT[format] || format, ...(known ? { width: size[0], height: size[1] } : {}) };
}
