// Pages read without a browser: a plain request, and the text worked out from the HTML (static-page.mjs). It takes about a
// second instead of several, and many pages can be read together. It is used only for what is surely complete: text files,
// and pages where an article was found. For everything else the answer is a reason, and a browser reads the page.

import { createRequire } from 'node:module';
import { Worker } from 'node:worker_threads';
import { openUrl, requestError } from './request.mjs';

// For the request and the whole answer: a slow site is better left to the browser, that is already opening other pages.
const REQUEST_MS = 8000;
// A frame is read after its page, that is already waiting to be given.
const FRAME_MS = 5000;
// Measured on a small computer: 0.2 s for a page, 1.5 s for the heaviest.
const READ_MS = 5000;
const MAX_BYTES = 5 * 1024 * 1024;
const WORKERS = 2;
const WORKER_MB = 512;

// As a browser says: many sites answer something else, or nothing, to who does not say what it is.
const HEADERS = {
  'user-agent': 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0',
  accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'accept-language': 'en-US,en;q=0.5',
};

const HTML = /^(text\/html|application\/xhtml\+xml)$/;
const XML = /^(text|application)\/(xml|[\w.-]+\+xml)$/;
const TEXT = /^(text\/[\w.+-]+|application\/(json|[\w.-]+\+json|x-ndjson|yaml|x-yaml|toml))$/;
const MEDIA = /^(image|video|audio)\/(?!svg)/;

// linkedom comes with "npm install", that some installations skip: without it only the text files are read here.
export const canReadHtml = (() => {
  try { createRequire(import.meta.url).resolve('linkedom'); return true; } catch { return false; }
})();

// ── What was received ────────────────────────────────────────────────────────

async function receive(res) {
  const chunks = [];
  let size = Number(res.headers.get('content-length')) || 0;
  if (size > MAX_BYTES) { await res.body?.cancel(); return null; }
  size = 0;
  for await (const chunk of res.body || []) {
    size += chunk.length;
    if (size > MAX_BYTES) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// The text of an answer, or null when its encoding is not declared and is not UTF-8: a browser can guess it.
function decode(buf, contentType, type) {
  const start = buf.toString('latin1', 0, 2048);
  const mark = buf[0] === 0xff && buf[1] === 0xfe ? 'utf-16le' : buf[0] === 0xfe && buf[1] === 0xff ? 'utf-16be' : buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf ? 'utf-8' : null;
  const declared = mark || /charset\s*=\s*["']?([\w:-]+)/i.exec(contentType)?.[1]
    || (HTML.test(type) ? /<meta[^>]+charset\s*=\s*["']?\s*([\w:-]+)/i : XML.test(type) ? /^\s*<\?xml[^>]+encoding\s*=\s*["']([\w:-]+)/i : /(?!)/).exec(start)?.[1];
  try { return new TextDecoder(declared || 'utf-8', { fatal: !declared }).decode(buf); } catch { return null; }
}

// JSON is often sent as HTML.
function isJson(text) {
  const t = text.trim();
  if (!/^[[{]/.test(t)) return false;
  try { JSON.parse(t); return true; } catch { return false; }
}

// XML on one line gets a line break between its tags, as in XML_PAGE_FN.
function xmlPage(source) {
  const text = source.trim();
  if (!/^<[?!a-z]/i.test(text)) return null;
  const lines = text.length / text.split('\n').length < 1000 ? text
    : text.split(/(<!\[CDATA\[[^]*?\]\]>|<!--[^]*?-->)/).map((part, i) => (i % 2 ? part : part.replace(/>\s*</g, '>\n<'))).join('');
  const title = /<title\b[^>]*>\s*(?:<!\[CDATA\[)?([^<\]]*)/i.exec(text.split(/<(?:item|entry|url)\b/i)[0])?.[1] || '';
  return { text: lines, title: title.trim(), textFile: true };
}

// ── The threads that read the HTML ───────────────────────────────────────────

const workers = [];
const waiting = [];

function next(w) {
  const job = waiting.shift();
  w.job = job;
  if (!job) return;
  w.thread ||= open(w);
  w.timer = setTimeout(() => close(w, { error: `the page took more than ${READ_MS / 1000} s to be read` }), READ_MS);
  w.thread.postMessage({ html: job.html, url: job.url, frame: job.frame });
}

function open(w) {
  const thread = new Worker(new URL('./direct-worker.mjs', import.meta.url), { resourceLimits: { maxOldGenerationSizeMb: WORKER_MB } });
  const mine = (fn) => (value) => { if (w.thread === thread) fn(value); };
  thread.on('message', mine((page) => answer(w, page)));
  thread.on('error', mine((err) => close(w, { error: err.message })));
  thread.on('exit', mine((code) => close(w, { error: `the reading stopped (${code})` })));
  return thread;
}

function answer(w, page) {
  clearTimeout(w.timer);
  const { job } = w;
  next(w);
  job?.resolve(page);
}

// The thread is lost: the next page gets a new one.
function close(w, page) {
  const { thread } = w;
  w.thread = null;
  thread?.terminate();
  answer(w, page);
}

function readInThread(html, url, frame) {
  return new Promise((resolve) => {
    waiting.push({ html, url, frame, resolve });
    let w = workers.find((x) => !x.job);
    if (!w && workers.length < WORKERS) workers.push(w = { thread: null, job: null, timer: null });
    if (w) next(w);
  });
}

// To be called when there are no more pages: a thread keeps the process alive.
export async function closeReaders() {
  await Promise.all(workers.splice(0).map((w) => { const { thread } = w; w.thread = null; clearTimeout(w.timer); return thread?.terminate(); }));
}

// ── The page ─────────────────────────────────────────────────────────────────

// Why the text of a page may not be all of it, or null. A page drawn by script has in its HTML only the frame: menus,
// placeholders, a few lines. Then Readability finds no article, or a small one in a page full of other things.
const ARTICLE_MIN_CHARS = 1000;
const ARTICLE_SURE_CHARS = 2000;

function incompleteReason({ own, pageChars, empty, partial }) {
  if (empty) return `the HTML has an empty box (${empty}) that a script fills`;
  if (partial) return 'a table of the page does not have all its rows in the HTML';
  if (!own) return 'no article in the HTML of the page';
  if (own < ARTICLE_MIN_CHARS) return `only ${own} characters of article in the HTML of the page`;
  if (own < ARTICLE_SURE_CHARS && own * 3 < pageChars) return `the article in the HTML (${own} characters) is a small part of the page`;
  return null;
}

// A frame is usually all content, and its article could lack a title or a line. A long one can be a page with its menus:
// then the article is taken, when it is good for the browsers too (see camofox.mjs).
const FRAME_WHOLE_CHARS = 3000;

function frameText({ text, own, pageChars, whole }) {
  return pageChars > FRAME_WHOLE_CHARS && (own >= ARTICLE_MIN_CHARS || own * 3 >= pageChars) ? text : whole;
}

// Returns { ok: true, text, title, publishedTime, byline, textFile }, { media: type }, or { reason }, with httpStatus when
// the site answered. final: no browser must open the address. siteFails: the other pages of the site would fail too.
// frames: the addresses of the frames that can hold a part of the page. With frameOf (the address of the page that shows it)
// the address is one of those: all its text is good, however short, and nothing: true means that there is none to read.
export async function readDirect(url, { frameOf = null } = {}) {
  const ms = frameOf ? FRAME_MS : REQUEST_MS;
  let httpStatus = null;
  const no = (reason, more) => ({ ok: false, reason, httpStatus, ...more });
  try {
    const headers = frameOf ? { ...HEADERS, referer: `${new URL(frameOf).origin}/` } : HEADERS;
    const { res, url: at, error, final } = await openUrl(url, { headers, signal: AbortSignal.timeout(ms) });
    if (error) return no(error, { final: final === true });
    httpStatus = res.status;
    const leave = async (reason, more) => { await res.body?.cancel(); return no(reason, more); };
    if (res.status !== 200) return await leave(`HTTP ${res.status}`, { siteFails: [401, 403, 429, 503].includes(res.status) });
    const contentType = res.headers.get('content-type') || '';
    const type = contentType.split(';')[0].trim().toLowerCase();
    if (MEDIA.test(type)) return await leave('not a text', { media: type });
    const html = HTML.test(type);
    if (!html && !XML.test(type) && !TEXT.test(type)) return await leave(`not a page or a text file (${type || 'type not declared'})`);
    if (html && !canReadHtml) return await leave('linkedom is not installed');
    const buf = await receive(res);
    if (!buf) return no(`over ${MAX_BYTES / 1024 / 1024} MB`);
    const text = decode(buf, contentType, type);
    if (text === null || text.includes('\0')) return no('the encoding of the text is not known');
    if (!text.trim()) return no('empty answer', { nothing: true });
    if (!html || isJson(text)) {
      const file = XML.test(type) ? xmlPage(text) : { text: text.replace(/\r\n/g, '\n'), title: '', textFile: true };
      return file ? { ok: true, httpStatus, ...file } : no('not a valid XML');
    }
    const page = await readInThread(text, at, !!frameOf);
    if (page.error) return no(page.error);
    if (page.interstitial) return no('an intermediate page, that only a browser can pass', { nothing: page.interstitial === 'blank' });
    if (page.refresh !== undefined) return no('the page opens another one by itself');
    const reason = incompleteReason(page);
    if (frameOf) return page.consent || !page.whole.trim() ? no('no text of the page', { nothing: true }) : { ok: true, httpStatus, text: frameText(page) };
    return reason ? no(reason) : { ok: true, httpStatus, ...page };
  } catch (err) {
    const { code, text } = requestError(err, ms);
    return no(text, { siteFails: code === 'TIMEOUT' || httpStatus === null });
  }
}
