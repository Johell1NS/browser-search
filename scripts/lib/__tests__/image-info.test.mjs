// Format and size of an image from its bytes, name of its file, Wikimedia previews.
// Run: node scripts/lib/__tests__/image-info.test.mjs

import assert from 'node:assert';
import { fileName, wikimediaPreview } from '../image-address.mjs';
import { imageFormat, imageInfo } from '../image-info.mjs';

const b64 = (s) => Buffer.from(s, 'base64');
// Real files of 70x50 pixels. The last ones are cut after the part that has the size.
const REAL = {
  jpeg: ['jpeg', '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAFA3PEY8MlBGQUZaVVBfeMiCeG5uePWvuZHI////////////////////////////////////////////////////2wBDAVVaWnhpeOuCguv/////////////////////////////////////////////////////////////////////////wAARCAAyAEYDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL'],
  'jpeg, progressive': ['jpeg', '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAFA3PEY8MlBGQUZaVVBfeMiCeG5uePWvuZHI////////////////////////////////////////////////////2wBDAVVaWnhpeOuCguv/////////////////////////////////////////////////////////////////////////wgARCAAyAEYDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAL/xAAW'],
  png: ['png', 'iVBORw0KGgoAAAANSUhEUgAAAEYAAAAyCAIAAABu/zoEAAAAWElEQVR4nO3PAQ3AIADAMEAI/qUgCxNPyJ5WwTbP3uNf1uuA71kqsFRgqcBSgaUCSwWWCiwVWCqwVGCpwFKBpQJLBZYKLBVYKrBUYKnAUoGlAksFlgosFVwSKgFoKiV6MAAAAABJRU5ErkJggg=='],
  gif: ['gif', 'R0lGODdhRgAyAIEAAMgeHgAAAAAAAAAAACwAAAAARgAyAEAIYQABCBxIsKDBgwgTKlzIsKHDhxAjSpxIsaLFixgzatzIsaPHjyBDihxJsqTJkyhTqlzJsqXLlzBjypxJs6bNmzhz6tzJs6fPn0CDCh1KtKjRo0iTKl3KtKnTp1CjSp3qMCAAOw=='],
  'webp, lossy': ['webp', 'UklGRkoAAABXRUJQVlA4ID4AAADQAwCdASpGADIAP3G412S0ryunIagCkC4JaQAADHThw4cOHDhwrAAA/t+APoaL1T/+onsI775gooATVHAAAA=='],
  'webp, lossless': ['webp', 'UklGRiQAAABXRUJQVlA4TBcAAAAvRUAMAAdQjyLXo/8BICH8f69F9D8FAgA='],
  'webp, alpha': ['webp', 'UklGRnQAAABXRUJQVlA4WAoAAAAQAAAARQAAMQAAQUxQSBAAAAABB1CtiAgACeH/ey2i/ykQVlA4ID4AAADQAwCdASpGADIAP3G412S0ryunIagCkC4JaQAADHThw4cOHDhwrAAA'],
  bmp: ['bmp', 'Qk2WAgAAAAAAAD4AAAAoAAAARgAAADIAAAABAAEAAAAAAFgCAADEDgAAxA4AAAIAAAACAAAA'],
};

const u16 = (...n) => Buffer.concat(n.map((v) => { const b = Buffer.alloc(2); b.writeUInt16BE(v); return b; }));
const u32 = (...n) => Buffer.concat(n.map((v) => { const b = Buffer.alloc(4); b.writeUInt32BE(v); return b; }));
const heif = (brand, ...sizes) => Buffer.concat([u32(24), Buffer.from(`ftyp${brand}`), u32(0), Buffer.from('mif1miaf'), ...sizes.flatMap(([w, h]) => [u32(20), Buffer.from('ispe'), u32(0, w, h)])]);
const svg = (s) => { const { format, width, height } = imageInfo(Buffer.from(s)) || {}; return [format, width, height]; };

const TESTS = {
  'real files': () => {
    for (const [name, [format, data]] of Object.entries(REAL)) {
      const { ext, ...info } = imageInfo(b64(data));
      assert.deepEqual(info, { format, width: 70, height: 50 }, name);
      assert.equal(ext, format === 'jpeg' ? 'jpg' : format, name);
    }
  },
  'avif and heic: the size of the picture, not of its tiles': () => {
    assert.deepEqual(imageInfo(heif('avif', [512, 512], [4000, 3000], [512, 512])), { format: 'avif', ext: 'avif', width: 4000, height: 3000 });
    assert.equal(imageInfo(heif('heic', [70, 50])).format, 'heic');
    assert.equal(imageInfo(heif('isom', [70, 50])), null, 'an mp4 video begins in the same way');
  },
  'tiff in both byte orders, ico with several sizes': () => {
    const big = Buffer.concat([Buffer.from('MM\0*'), u32(8), u16(2), u16(256, 3), u32(1), u16(70, 0), u16(257, 4), u32(1, 50), u32(0)]);
    assert.deepEqual(imageInfo(big), { format: 'tiff', ext: 'tif', width: 70, height: 50 });
    const little = Buffer.from([0x49, 0x49, 42, 0, 8, 0, 0, 0, 2, 0, 0, 1, 3, 0, 1, 0, 0, 0, 70, 0, 0, 0, 1, 1, 3, 0, 1, 0, 0, 0, 50, 0, 0, 0, 0, 0, 0, 0]);
    assert.deepEqual(imageInfo(little), { format: 'tiff', ext: 'tif', width: 70, height: 50 });
    const entry = (w, h) => [w, h, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    assert.deepEqual(imageInfo(Buffer.from([0, 0, 1, 0, 2, 0, ...entry(16, 16), ...entry(0, 0)])), { format: 'ico', ext: 'ico', width: 256, height: 256 });
  },
  'svg: also after a declaration, a comment and a doctype; an HTML page with an svg is not one': () => {
    assert.deepEqual(svg('<svg xmlns="http://www.w3.org/2000/svg" width="70" height="50px"></svg>'), ['svg', 70, 50]);
    assert.deepEqual(svg('\uFEFF<?xml version="1.0"?>\n<!-- a > b -->\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "x.dtd" [<!ENTITY a "b">]>\n<svg:svg viewBox="0 0 70.2 50" width="100%"/>'), ['svg', 70, 50]);
    assert.deepEqual(svg('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), ['svg', undefined, undefined]);
    assert.equal(imageInfo(Buffer.from('<!DOCTYPE html><html><body><svg width="1" height="1"></svg></body></html>')), null);
  },
  'what is not an image': () => {
    for (const s of ['', 'x', '%PDF-1.7 and more text after it', 'PK\x03\x04 and more text after it', 'BMW is a car maker of Munich, Germany', '{"a": 1, "b": [1, 2, 3], "c": null}', '<rss version="2.0"><channel></channel></rss>']) {
      assert.equal(imageFormat(Buffer.from(s)), null, s);
    }
  },
  'a file cut before its size has no width': () => {
    assert.deepEqual(imageInfo(b64(REAL.jpeg[1]).subarray(0, 60)), { format: 'jpeg', ext: 'jpg' });
    assert.deepEqual(imageInfo(b64(REAL.png[1]).subarray(0, 18)), { format: 'png', ext: 'png' });
  },
  'file names that every system accepts': () => {
    assert.equal(fileName('https://a.example/x/Caf%C3%A9%20%E2%80%94%20Piet%C3%A0:1.JPG?w=3', 1), '01-Cafe_Pieta_1');
    assert.equal(fileName('https://a.example/x/logo.svg.png', 12, 3), '012-logo');
    assert.equal(fileName('https://a.example/', 2), '02-image');
    assert.equal(fileName('https://a.example/%E0%A4%A/..%2F..%2Fetc%2Fpasswd', 3), '03-etc_passwd');
    assert.equal(fileName('https://a.example/%E0%A4%A.jpg', 3), '03-E0_A4_A');
    assert.ok(fileName(`https://a.example/${'a'.repeat(500)}.jpg`, 1).length < 70);
  },
  'Wikimedia: the preview of an original, and of a preview with another width': () => {
    const base = 'https://upload.wikimedia.org/wikipedia/commons';
    const jpg = `${base}/thumb/1/14/A_%22b%22.jpg/1280px-A_%22b%22.jpg`;
    assert.equal(wikimediaPreview(`${base}/1/14/A_%22b%22.jpg`), jpg);
    assert.equal(wikimediaPreview(`${base}/thumb/1/14/A_%22b%22.jpg/777px-A_%22b%22.jpg`), jpg);
    assert.equal(wikimediaPreview(`${base}/8/80/L.svg`), `${base}/thumb/8/80/L.svg/1280px-L.svg.png`);
    assert.equal(wikimediaPreview(`${base}/8/80/T.tif`), `${base}/thumb/8/80/T.tif/lossy-page1-1280px-T.tif.jpg`);
    for (const other of [`${base}/8/80/Video.webm`, 'https://example.com/wikipedia/commons/1/14/A.jpg']) assert.equal(wikimediaPreview(other), null, other);
  },
};

let failed = 0;
for (const [name, fn] of Object.entries(TESTS)) {
  try { fn(); console.log(`✓ ${name}`); } catch (err) { failed++; console.log(`✗ ${name}\n  ${err.message}`); }
}
console.log(`\n${Object.keys(TESTS).length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
