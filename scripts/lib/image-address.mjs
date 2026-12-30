// What save-images.mjs takes from the address of an image.

// The number is the position in the command. Only characters that every system accepts; the
// extension is not the one of the address, but the one of the real format, and is added by who saves the file.
export function fileName(url, position, digits = 2) {
  let name = new URL(url).pathname.split('/').filter(Boolean).pop() || '';
  try { name = decodeURIComponent(name); } catch { /* it stays as it is */ }
  name = name.replace(/(?:\.(?:jpe?g|png|gif|webp|avif|heic|bmp|tiff?|ico|svg))+$/i, '').normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9-]+/g, '_').replace(/^[_-]+/, '').slice(0, 60).replace(/[_-]+$/, '');
  return `${String(position).padStart(digits, '0')}-${name || 'image'}`;
}

// Wikimedia limits the downloads of the originals and asks to use its previews, that exist only in some widths
// (https://w.wiki/GHai). The address of the preview comes from the one of the original.
export const WIKIMEDIA_PX = 1280;
export function wikimediaPreview(url) {
  const m = /^https?:\/\/upload\.wikimedia\.org\/wikipedia\/([\w-]+)\/(?:thumb\/)?([0-9a-f])\/([0-9a-f]{2})\/([^/?#]+)/i.exec(url);
  if (!m) return null;
  const [, wiki, a, ab, name] = m;
  const ext = /\.(\w+)$/.exec(name)?.[1].toLowerCase();
  const file = { svg: `${WIKIMEDIA_PX}px-${name}.png`, webp: `${WIKIMEDIA_PX}px-${name}.png`, tif: `lossy-page1-${WIKIMEDIA_PX}px-${name}.jpg`, tiff: `lossy-page1-${WIKIMEDIA_PX}px-${name}.jpg` }[ext]
    || (['jpg', 'jpeg', 'png', 'gif'].includes(ext) && `${WIKIMEDIA_PX}px-${name}`);
  return file ? `https://upload.wikimedia.org/wikipedia/${wiki}/thumb/${a}/${ab}/${name}/${file}` : null;
}
