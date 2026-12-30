#!/usr/bin/env node
// Saves images of the web on this computer, to look at them: a plain request first, CloakBrowser for the ones that the
// site refuses. Only images: what a file is comes from its bytes, never from its name or from what the server says.

import { mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { splitEquals, unknownOption, wholeNumber, withScheme } from './lib/args.mjs';
import { fileName, WIKIMEDIA_PX, wikimediaPreview } from './lib/image-address.mjs';
import { imageFormat, imageInfo } from './lib/image-info.mjs';
import { waitForChallenge } from './cloak/challenges.mjs';
import { blockedRedirect, blockedUrl } from './cloak/lib/url-validation.mjs';

const VERSION = (() => {
  try { return JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'package.json'), 'utf8')).version; } catch { return '0.0.0'; }
})();

const HOSTS_TOGETHER = 4;
const SAME_HOST_PAUSE_MS = 500;
const MAX_REDIRECTS = 5;
// A site that says "too many requests" often says how long to wait: a short time is waited, up to this total for each
// site, because many shell tools stop a command after 120 s.
const MAX_WAIT_MS = 15000;
const SITE_WAIT_MS = 60000;
const CLOAK_PAGES = 2;
const CHALLENGE_MS = 20000;
// The common formats first: many agents cannot look at an AVIF.
const ACCEPT = 'image/jpeg,image/png,image/gif,image/webp;q=0.9,image/*;q=0.8,*/*;q=0.5';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;

function help() {
  process.stderr.write(`save-images v${VERSION} — saves images of the web, to look at them

USAGE:
  node save-images.mjs <image-url> [image-url2 ...] [options]

  The URL is the one of the image file ("img_src" in the image results of searxng.mjs), not of the page.

OPTIONS:
  --out <folder>   Where to save (created if missing). Default: a new folder in the temporary one of the system.
                   A file that exists is never overwritten
  --max-mb <n>     Largest file accepted (default: 20)
  --timeout <ms>   Time for each image and for each attempt (default: 30000)

OUTPUT: JSON with "folder" and "results", in the order given: file, format, width, height, bytes; or the reason.
`);
  process.exit(0);
}

function argError(error) {
  process.stdout.write(JSON.stringify({ version: VERSION, ok: false, error: `No image was saved: ${error}. Correct it and run the command again.` }) + '\n');
  process.exit(1);
}

const VALUE_FLAGS = ['--out', '--max-mb', '--timeout'];

function parseArgs() {
  const all = splitEquals(process.argv.slice(2));
  if (!all.length || all.includes('--help') || all.includes('-h')) help();
  const flags = {};
  const urls = [];
  for (let i = 0; i < all.length; i++) {
    if (VALUE_FLAGS.includes(all[i])) flags[all[i]] = all[++i];
    else if (/^--?[a-z]/i.test(all[i])) argError(unknownOption(all[i], VALUE_FLAGS));
    else urls.push(withScheme(all[i].replace(/^\/\/(?=[^/])/, 'https://')));
  }
  const number = (flag, def, unit) => {
    if (!(flag in flags)) return def;
    const { value, error } = wholeNumber(flag, flags[flag], unit);
    if (error) argError(error);
    return value;
  };
  const maxMb = number('--max-mb', 20);
  if (!maxMb) argError('--max-mb starts from 1');
  const timeout = number('--timeout', 30000, 'milliseconds');
  if (timeout < 1000) argError(`--timeout is in milliseconds: ${timeout} seconds are ${timeout * 1000}`);
  if ('--out' in flags && (!flags['--out']?.trim() || /^--/.test(flags['--out']))) argError('--out needs a folder');
  if (!urls.length) argError('no address given');
  return { urls: [...new Set(urls)], out: flags['--out'], maxBytes: maxMb * 1024 * 1024, timeout };
}

// An answer that is not the image. retry: CloakBrowser may get it.
class Refused extends Error {
  constructor(message, { retry = false, status, limited = false, waitMs = 0 } = {}) {
    super(message);
    Object.assign(this, { retry, status, limited, waitMs });
  }
}

// ── What was received ────────────────────────────────────────────────────────

// buf: the whole file, or its first bytes. An HTML page in place of the image can be a check on bots.
function notImage(buf, type) {
  if (/html/i.test(type) || /^\s*(?:<!DOCTYPE html|<html|<head|<body)/i.test(buf.toString('latin1', 0, 500))) {
    return new Refused('the address gives a web page, not an image: use the address of the image file', { retry: true });
  }
  return new Refused(`not an image${type ? ` (${type.split(';')[0].trim()})` : ''}: only images are saved`);
}

const tooBig = (n, opts) => new Refused(`the image is over the limit (${mb(n)}, limit ${mb(opts.maxBytes)}): use a smaller version of it, or raise --max-mb`);

function check(buf, type) {
  if (!buf.length) throw new Refused('empty answer', { retry: true });
  const info = imageInfo(buf);
  if (!info) throw notImage(buf, type);
  // An SVG can have no size of its own.
  if (!info.width && info.format !== 'svg') throw new Refused(`the ${info.format} file is damaged or incomplete`, { retry: true });
  return { buf, info };
}

function httpError(status, headers) {
  const wait = Number(headers.get('retry-after'));
  if (status === 429) {
    const asks = wait > 0 ? `, it asks to wait ${wait < 120 ? `${wait} s` : `${Math.ceil(wait / 60)} min`}` : '';
    return new Refused(`HTTP 429: too many requests to this site${asks}`, { status, retry: true, limited: true, waitMs: wait > 0 ? wait * 1000 : 0 });
  }
  return new Refused(`HTTP ${status}`, { status, retry: ![404, 410].includes(status) });
}

// ── Plain request ────────────────────────────────────────────────────────────

async function download(url, opts) {
  const signal = AbortSignal.timeout(opts.timeout);
  try {
    let at = url;
    let res;
    for (let hop = 0; ; hop++) {
      res = await fetch(at, { headers: { accept: ACCEPT }, redirect: 'manual', signal });
      const to = res.status >= 300 && res.status < 400 && res.headers.get('location');
      if (!to) break;
      await res.body?.cancel();
      if (hop === MAX_REDIRECTS || !URL.canParse(to, at)) throw new Refused('too many redirects, or a wrong one', { retry: true });
      const next = new URL(to, at).href;
      // Every step is checked before it is opened.
      const blocked = await blockedRedirect(at, next);
      if (blocked) throw new Refused(blocked);
      if (!/^https?:/i.test(next)) throw new Refused(`redirect to an address that is not of the web (${next.slice(0, 80)})`);
      at = next;
    }
    if (!res.ok) {
      await res.body?.cancel();
      throw httpError(res.status, res.headers);
    }
    const type = res.headers.get('content-type') || '';
    const declared = Number(res.headers.get('content-length'));
    const chunks = [];
    let size = 0;
    let known = false;
    for await (const chunk of res.body || []) {
      chunks.push(chunk);
      size += chunk.length;
      // A file that is not an image is left at its first bytes. A text can be an SVG: it is judged at the end.
      if (!known && size >= 32) {
        const head = Buffer.concat(chunks);
        if (!imageFormat(head) && !/^[\s\uFEFF]*</.test(head.toString('utf8'))) throw notImage(head, type);
        known = true;
      }
      if (Math.max(size, declared || 0) > opts.maxBytes) throw tooBig(Math.max(size, declared || 0), opts);
    }
    return check(Buffer.concat(chunks), type);
  } catch (err) {
    if (err instanceof Refused) throw err;
    if (err.name === 'TimeoutError' || err.name === 'AbortError') throw new Refused(`no complete answer in ${Math.round(opts.timeout / 1000)} s`, { retry: true, limited: true });
    const code = err.cause?.code || err.cause?.message || err.message;
    if (code === 'ENOTFOUND') throw new Refused('the site does not exist (ENOTFOUND)');
    throw new Refused(`connection failed (${code})`, { retry: true });
  }
}

// site.left: how long this site can still be waited for.
async function downloadPatiently(url, opts, site) {
  for (;;) {
    try {
      return await download(url, opts);
    } catch (err) {
      const wait = err.waitMs + 300;
      if (!err.waitMs || err.waitMs > MAX_WAIT_MS || wait > site.left) throw err;
      site.left -= wait;
      await sleep(wait);
    }
  }
}

// ── CloakBrowser ─────────────────────────────────────────────────────────────

// One browser for all the images, opened only if one of them needs it.
let browser = null;
async function openBrowser() {
  // No "Update available" notice: see cloak-fetch.mjs.
  process.env.CLOAKBROWSER_AUTO_UPDATE ??= 'false';
  let launch;
  try {
    ({ launch } = await import('cloakbrowser'));
  } catch (err) {
    throw new Error(err.code === 'ERR_MODULE_NOT_FOUND' ? "cloakbrowser is not installed: run 'npm install' in the folder of the skill" : err.message);
  }
  browser = await launch({ headless: true });
  return browser;
}

async function downloadWithCloak(url, opts) {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    // The image can come after a check: the last answer for the page counts, not the first.
    let last = null;
    page.on('response', (r) => {
      try { if (r.request().isNavigationRequest() && r.frame() === page.mainFrame()) last = r; } catch { /* page closed */ }
    });
    const downloading = new Promise((r) => { page.once('download', r); });
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: opts.timeout });
    } catch (err) {
      if (!/Download is starting/.test(err.message)) throw err;
      // An image that the site sends as a file to save.
      const file = await Promise.race([downloading, sleep(5000)]);
      if (!file) throw new Error('the file could not be saved');
      const blocked = await blockedRedirect(url, file.url());
      if (blocked) throw new Error(blocked);
      const path = await Promise.race([file.path(), sleep(opts.timeout)]);
      if (!path) throw new Error(`no complete answer in ${Math.round(opts.timeout / 1000)} s`);
      const { size } = statSync(path);
      if (size > opts.maxBytes) throw tooBig(size, opts);
      return check(await readFile(path), '');
    }
    await waitForChallenge(page, CHALLENGE_MS, last);
    const blocked = await blockedRedirect(url, page.url());
    if (blocked) throw new Error(blocked);
    if (!last) throw new Error('no answer');
    const headers = last.headers();
    if (Number(headers['content-length']) > opts.maxBytes) throw tooBig(Number(headers['content-length']), opts);
    const buf = await Promise.race([last.body(), sleep(opts.timeout)]);
    if (buf?.length > opts.maxBytes) throw tooBig(buf.length, opts);
    // The status matters only without an image: some sites give it with a wrong one.
    if (last.status() >= 400 && !(buf && imageFormat(buf))) throw new Error(`HTTP ${last.status()}`);
    if (!buf) throw new Error('no complete answer');
    return { ...check(buf, headers['content-type'] || ''), status: last.status() };
  } finally {
    await context.close().catch(() => {});
  }
}

// ── Files ────────────────────────────────────────────────────────────────────

let folder = null;
function prepareFolder(out) {
  if (!out) return;
  folder = resolve(out);
  try { mkdirSync(folder, { recursive: true }); } catch (err) { argError(`the folder ${folder} cannot be used (${err.code})`); }
}

function save(buf, name, ext) {
  folder ??= mkdtempSync(join(tmpdir(), 'browser-search-images-'));
  for (let n = 1; ; n++) {
    const file = join(folder, `${name}${n > 1 ? `-${n}` : ''}.${ext}`);
    try {
      writeFileSync(file, buf, { flag: 'wx' });
      return file;
    } catch (err) {
      if (err.code !== 'EEXIST') throw new Refused(`the file could not be written (${err.code}: ${file})`);
    }
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────

const opts = parseArgs();
prepareFolder(opts.out);
const start = Date.now();
const results = opts.urls.map((url) => ({ url, ok: false, reason: 'interrupted before its turn' }));
const digits = Math.max(2, String(opts.urls.length).length);

function output(extra = {}) {
  const saved = results.filter((r) => r.ok).length;
  const limited = results.filter((r) => r.httpStatus === 429 && !r.ok).length;
  if (limited) extra = { ...extra, warning: `${limited} image(s) not saved because the site limits the requests: wait a minute, then run the command again with only those` };
  return new Promise((r) => {
    process.stdout.write(`${JSON.stringify({ version: VERSION, ok: true, ...extra, saved, failed: results.length - saved, ...(folder ? { folder } : {}), results, elapsedMs: Date.now() - start })}\n`, r);
  });
}

function done(i, source, { buf, info }, extra = {}) {
  const url = opts.urls[i];
  const { format, width, height } = info;
  results[i] = { url, ok: true, file: save(buf, fileName(url, i + 1, digits), info.ext), format, ...(width ? { width, height } : {}), bytes: buf.length, source, ...extra };
}

const failed = (i, reason, status) => { results[i] = { url: opts.urls[i], ok: false, reason, ...(status ? { httpStatus: status } : {}) }; };

async function interrupted() {
  await output({ interrupted: true });
  await browser?.close().catch(() => {});
  process.exit(130);
}
process.on('SIGINT', interrupted);
process.on('SIGTERM', interrupted);

// Images that a plain request did not get: [{ i, reason, status }].
const refused = [];
const byHost = new Map();
await Promise.all(opts.urls.map(async (url, i) => {
  if (!/^https?:\/\/[^/?#\s]/i.test(url) || !URL.canParse(url)) return failed(i, 'invalid URL: it must be http:// or https:// followed by a host');
  const blocked = await blockedUrl(url);
  if (blocked) return failed(i, blocked);
  const { host } = new URL(url);
  byHost.set(host, [...(byHost.get(host) || []), i]);
}));

// The images of a site are asked one at a time. After "too many requests" or no answer, no more plain requests to it.
async function readHost(list) {
  const site = { left: SITE_WAIT_MS };
  let limit = null;
  let previewLimit = null;
  for (const [n, i] of list.sort((a, b) => a - b).entries()) {
    if (n && !previewLimit) await sleep(SAME_HOST_PAUSE_MS);
    const url = opts.urls[i];
    const preview = wikimediaPreview(url);
    let error = limit;
    if (!limit) {
      try {
        done(i, 'direct', await (preview ? download(url, opts) : downloadPatiently(url, opts, site)));
        continue;
      } catch (err) {
        if (!(err instanceof Refused)) throw err;
        error = err;
        if (err.limited) limit = err;
      }
    }
    if (preview && error.status === 429) {
      try {
        if (previewLimit) throw previewLimit;
        done(i, 'preview', await downloadPatiently(preview, opts, site), { warning: `the site limits the downloads of the originals: this is its preview ${WIKIMEDIA_PX} pixels wide` });
      } catch (err) {
        if (err.limited) previewLimit = err;
        failed(i, err.limited ? err.message : `${error.message}; preview: ${err.message}`, err.status || error.status);
      }
      continue;
    }
    failed(i, error.message, error.status);
    if (error.retry) refused.push({ i, error });
  }
}

async function pool(items, size, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(size, queue.length) }, async () => {
    while (queue.length) await fn(queue.shift());
  }));
}

await pool(byHost.values(), HOSTS_TOGETHER, readHost);

if (refused.length) {
  const why = (err) => String(err?.message || err).split('\n')[0].replace(/\x1b\[[\d;]*m/g, '').slice(0, 300);
  try {
    await openBrowser();
    await pool(refused, CLOAK_PAGES, async ({ i, error }) => {
      try {
        const got = await downloadWithCloak(opts.urls[i], opts);
        done(i, 'cloak', got, got.status >= 400 ? { httpStatus: got.status, warning: `HTTP ${got.status}: it can be a picture that says that the real one is not available, look at it before using it` } : {});
      } catch (err) {
        failed(i, `${error.message}; cloak: ${why(err)}`, error.status);
      }
    });
  } catch (err) {
    for (const { i, error } of refused) if (!results[i].ok) failed(i, `${error.message}; cloak: ${why(err)}`, error.status);
  }
  await browser?.close().catch(() => {});
}

await output();
process.exit(0);
