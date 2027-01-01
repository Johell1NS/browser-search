// The text of the frames of a page. A frame is another document, often of another site, that the page shows as its own part:
// the page cannot read it, and its text would be missing with nothing that says so. Every frame that can be content
// (FRAMES_FN in page-clone.mjs) is asked for with a plain request, whatever the page was read with.

import { blockedUrl } from '../cloak/lib/url-validation.mjs';
import { readDirect } from './direct.mjs';

const MAX_FRAMES = 10; // for each page
const TOGETHER = 6;
// A frame can say all in a few words ("Not working, for spare parts"). Under this there is only a label.
const MIN_CHARS = 20;

let free = TOGETHER;
const queue = [];
async function inTurn(fn) {
  if (free) free--;
  else await new Promise((resolve) => queue.push(resolve));
  try { return await fn(); } finally { if (queue.length) queue.shift()(); else free++; }
}

// Sites that refused a frame: the others would be refused too.
const refused = new Map();

// { text }, { reason } when the text could not be read, or {} when there is none: an image, an empty or missing document, a
// consent box, an address that must not be opened.
async function read(url, pageUrl) {
  const { host } = new URL(url);
  if (refused.has(host)) return { reason: refused.get(host) };
  if (await blockedUrl(url)) return {};
  const d = await readDirect(url, { frameOf: pageUrl });
  if (d.ok) return { text: d.text.trim() };
  if (d.media || d.final || d.nothing || [404, 410].includes(d.httpStatus)) return {};
  if (d.siteFails) refused.set(host, d.reason);
  return { reason: d.reason };
}

const flat = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// The browsers read some frames by themselves, when the page has little text of its own.
function alreadyIn(content, text) {
  const whole = flat(content);
  const lines = text.split('\n').map(flat).filter(Boolean);
  const size = (list) => list.reduce((n, line) => n + line.length, 0);
  return size(lines.filter((line) => whole.includes(line))) >= size(lines) * 0.8;
}

export function framesLeft(urls, reason) {
  const [what, them] = urls.length === 1 ? ['a frame', 'it'] : [`${urls.length} frames`, 'them'];
  return `the text of ${what} of the page is not in the content (${reason}): if something is missing, read ${them} from ${urls.slice(0, 3).join(' , ')}${urls.length > 3 ? ' ...' : ''}`;
}

// Returns { content, warning }: the content with the text of the frames at its end, each after a line with its address.
export async function addFrames(content, urls, pageUrl) {
  const got = await Promise.all(urls.slice(0, MAX_FRAMES).map(async (url) => ({ url, ...await inTurn(() => read(url, pageUrl)) })));
  let out = content;
  for (const { url, text } of got) {
    if (!text || text.length < MIN_CHARS || alreadyIn(out, text)) continue;
    out += `\n\n[Frame of the page: ${url.split('?')[0]}]\n${text}`;
  }
  const left = got.filter((f) => f.reason);
  const more = urls.slice(MAX_FRAMES);
  const reasons = [...new Set([...left.map((f) => f.reason), ...(more.length ? [`more than ${MAX_FRAMES} frames`] : [])])];
  return { content: out, ...(reasons.length ? { warning: framesLeft([...left.map((f) => f.url), ...more], reasons.join(', ')) } : {}) };
}
