#!/usr/bin/env node
// Fetch any URL through CloakBrowser stealth Chromium.
// Adapted from opencode-cloak-fetch (MIT) by PartMent
//
// v2.1.0 — Added per-origin persistent sessions and WebRTC IP spoofing.
// v2.2.0 — Several URLs in one browser, bounded networkidle wait, readability format.

import { detectChallenge, extractState, waitForChallenge } from './challenges.mjs';
import { INCOMPLETE, passInterstitial } from '../lib/interstitial.mjs';
import { blockedRedirect, localAllowed, validateUrlWithDns } from './lib/url-validation.mjs';
import { RateLimiter } from './lib/rate-limiter.mjs';
import { acquireSession } from './lib/session.mjs';
import { splitEquals, unknownOption, wholeNumber } from '../lib/args.mjs';
import { ADD_LEAD_FN, ADD_PANELS_FN, ARTICLE_TEXT_FN, CLEAN_CLONE_EXPR, APART_FRAME, EMBEDDED_TEXT_EXPR, FRAMES_EXPR, FULLER_TEXT_FN, MAIN_MIN_CHARS, MAIN_TEXT_EXPR, MAIN_WAIT_MS, ONLY_MENU_CHARS, PAGE_KIND_EXPR, PAGE_TEXT_EXPR, RESTORE_TABLES_FN, XML_PAGE_FN, domToText } from '../camofox/page-clone.mjs';
import { tableReader } from '../camofox/virtual-table.mjs';
import { CALM_MAX_MS, waitForCalm } from '../lib/calm.mjs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';

const SKILL_DIR_CLOAK = (() => {
  try {
    const pkgPath = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'package.json');
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
    if (pkg.name === 'browser-search') return join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  } catch {}
  return dirname(fileURLToPath(import.meta.url));
})();

let _cloakMod = null;
async function getCloak() {
  if (_cloakMod) return _cloakMod;
  try {
    // No "Update available" notice: from 0.7 on cloakbrowser needs a license key on every launch,
    // so following the notice would break the skill. CLOAKBROWSER_AUTO_UPDATE=true restores it.
    if (process.env.CLOAKBROWSER_AUTO_UPDATE === undefined) process.env.CLOAKBROWSER_AUTO_UPDATE = 'false';
    _cloakMod = await import('cloakbrowser');
    return _cloakMod;
  } catch (e) {
    const msg = e?.message || String(e);
    if (msg.includes('Cannot find package') && msg.includes('cloakbrowser') || e.code === 'ERR_MODULE_NOT_FOUND') {
      const hint = `cloakbrowser not installed — run 'npm install' in skill dir (${SKILL_DIR_CLOAK}) then 'node -e "import(\\'cloakbrowser\\').then(c=>c.ensureBinary())"' and verify with 'bash scripts/check.sh'`;
      // Emit structured JSON for smart-extract to parse
      process.stderr.write(JSON.stringify({ error: hint, code: 'CLOAK_NOT_INSTALLED', details: msg }) + '\n');
      process.exit(1);
    }
    throw e;
  }
}

const VERSION = '2.2.0';

function help() {
  process.stderr.write(`
Usage: node cloak-fetch.mjs <url> [url2 ...] [options]

  One URL  → one JSON object on stdout (as before).
  Several  → {"results":[...]}: one browser, a fresh context per URL (cookies and
             storage are not shared), --concurrency pages at a time.
             Not available with --session / --persistent.

Content:
  --format <fmt>        text (default), readability (main article, Mozilla
                        Readability; falls back to text), markdown (needs
                        markitdown on PATH; falls back to text), html
  --max-chars <n>       Truncate output to n chars (default: 100000)
  --expr "<js>"         Evaluate a JS expression on the loaded page and return its
                        result as content (DOM element → its text, object → JSON;
                        null/empty → content "" with exprEmpty: true). Overrides --format

Interaction:
  --scroll              Scroll progressively to load lazy content
  --wait <ms>           Max extra wait for the content to settle (default: 1000).
                        Ends earlier as soon as the page text stops changing
  --timeout <ms>        Navigation timeout (default: 30000)
  --retry <n>           Retry on failure
  --concurrency <n>     Pages loaded at once with several URLs (default: 2)

Stealth:
  --seed <num>          Fixed fingerprint seed
  --platform <name>     windows, macos, linux
  --brand <name>        Chrome, Edge, Opera, Vivaldi

Network:
  --proxy <url>         HTTP or SOCKS5 proxy (e.g. socks5://user:pass@host:1080)
  --geoip               Auto-detect timezone/locale from proxy
  --tz <timezone>       Force timezone (e.g. Europe/Rome)
  --locale <locale>     Force locale (e.g. it-IT)
  --webrtc-auto         Auto-spoof WebRTC IP to match proxy exit IP

Behavior:
  --humanize            Human-like mouse/keyboard (default: on)
  --no-humanize         Disable humanization
  --preset <name>       Humanize preset: default, careful

Session:
  --persistent <dir>    Persistent profile (cookies survive restarts)
  --session             Per-origin persistent session (auto profile per domain)

Other:
  --version, --help
  --verbose           Include stack traces in error output
  --no-rate-limit     Disable rate limiting (default: 30 req/min)
  --unsafe            Bypass SSRF protection (allow localhost/private IPs — DANGEROUS)
`);
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Flags followed by a value: their value must never be taken for a URL.
const STR_OPTS = {
  '--proxy': 'proxy', '--seed': 'seed', '--platform': 'platform',
  '--brand': 'brand', '--tz': 'timezone', '--locale': 'locale',
  '--preset': 'preset', '--persistent': 'persistent',
};
const NUM_OPTS = { '--timeout': 'timeout', '--retry': 'retry', '--wait': 'wait', '--max-chars': 'maxChars', '--concurrency': 'concurrency' };
const VALUE_FLAGS = new Set([...Object.keys(STR_OPTS), ...Object.keys(NUM_OPTS), '--format', '--expr']);
const FORMATS = ['text', 'readability', 'markdown', 'html'];
const SWITCHES = ['--scroll', '--geoip', '--webrtc-auto', '--humanize', '--no-humanize', '--session', '--version', '--help', '--verbose', '--no-rate-limit', '--unsafe'];

function argError(error) {
  process.stderr.write(JSON.stringify({ error }) + '\n');
  process.exit(1);
}

function parseArgs() {
  const args = splitEquals(process.argv.slice(2));
  if (args.includes('--help')) { help(); process.exit(0); }
  if (args.includes('--version')) { process.stderr.write(JSON.stringify({ tool: 'cloak-fetch', version: VERSION }) + '\n'); process.exit(0); }

  const idx = f => { const i = args.indexOf(f); return i >= 0 && i + 1 < args.length ? i : -1; };
  const has = f => args.includes(f);

  const opts = {
    urls: [],
    format: 'text',
    maxChars: 100000,
    scroll: has('--scroll'),
    wait: 1000,
    timeout: 30000,
    retry: 0,
    concurrency: 2,
    humanize: !has('--no-humanize'),
    preset: 'default',
    proxy: null,
    geoip: has('--geoip'),
    seed: null,
    platform: null,
    brand: null,
    timezone: null,
    locale: null,
    persistent: null,
    useSession: has('--session'),
    webrtcAuto: has('--webrtc-auto'),
    json: true,
    verbose: has('--verbose'),
    noRateLimit: has('--no-rate-limit'),
    unsafe: has('--unsafe') || localAllowed(),
  };

  for (const [flag, key] of Object.entries(STR_OPTS)) {
    const i = idx(flag);
    if (i >= 0) opts[key] = args[i + 1];
  }
  for (const [flag, key] of Object.entries(NUM_OPTS)) {
    if (!has(flag)) continue;
    const { value, error } = wholeNumber(flag, args[args.indexOf(flag) + 1], /timeout|wait/.test(flag) ? 'milliseconds' : '');
    if (error) argError(error);
    opts[key] = value;
  }
  const ei = idx('--expr');
  opts.expr = ei >= 0 ? args[ei + 1] : null;
  const fi = idx('--format');
  if (fi >= 0) {
    const v = args[fi + 1];
    if (!FORMATS.includes(v)) argError(`--format is one of ${FORMATS.join(', ')}, not "${v}"`);
    opts.format = v;
  }

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (VALUE_FLAGS.has(a)) { i++; continue; }
    if (a.startsWith('--')) {
      if (!SWITCHES.includes(a)) argError(unknownOption(a, [...VALUE_FLAGS, ...SWITCHES]));
      continue;
    }
    opts.urls.push(a);
  }
  opts.concurrency = Math.max(1, opts.concurrency);
  if (!opts.urls.length) { process.stderr.write(JSON.stringify({ error: 'Please specify a URL' }) + '\n'); help(); process.exit(1); }
  if (opts.urls.length > 1 && (opts.persistent || opts.useSession)) {
    process.stderr.write(JSON.stringify({ error: '--session and --persistent accept a single URL' }) + '\n');
    process.exit(1);
  }
  return opts;
}

function truncate(text, maxChars) {
  if (!text || text.length <= maxChars) return text || '';
  return text.slice(0, maxChars) + '\n\n[truncated]';
}

function launchOptions(opts) {
  const launchOpts = {
    headless: true,
    ...(opts.humanize && { humanize: true, ...(opts.preset !== 'default' && { humanPreset: opts.preset }) }),
    ...(opts.proxy && { proxy: opts.proxy }),
    ...(opts.geoip && { geoip: true }),
    ...(opts.timezone && { timezone: opts.timezone }),
    ...(opts.locale && { locale: opts.locale }),
  };
  const extraArgs = [];
  if (opts.seed) extraArgs.push(`--fingerprint=${opts.seed}`);
  if (opts.platform) extraArgs.push(`--fingerprint-platform=${opts.platform}`);
  if (opts.brand) extraArgs.push(`--fingerprint-brand=${opts.brand}`);
  if (opts.webrtcAuto) extraArgs.push(`--fingerprint-webrtc-ip=auto`);
  if (extraArgs.length > 0) launchOpts.args = extraArgs;
  return launchOpts;
}

// Waits up to maxMs for the page text to stop changing (two equal readings in a row).
// A static page is done after ~0.5s; a page still rendering gets the whole budget.
async function waitForSettle(page, maxMs) {
  if (!(maxMs > 0)) return;
  const deadline = Date.now() + maxMs;
  let prev = -1;
  while (Date.now() < deadline) {
    const len = await page.evaluate(() => (document.body ? document.body.innerText : document.documentElement?.textContent || '').length).catch(() => -2);
    if (len > 0 && len === prev) return;
    prev = len;
    await sleep(Math.min(250, Math.max(0, deadline - Date.now())));
  }
}

// Some pages stay still for a moment with nearly no text, with the consent box alone (YouTube) or with their menus,
// before showing the rest. Waits up to maxMs for the text of the page, menus and banners excluded. A page with its text
// returns at once, and so does one that cannot change (no scripts). Returns the characters shown apart from the menus.
async function waitForPageText(page, maxMs) {
  const deadline = Date.now() + maxMs;
  let waited = false;
  let chars = null;
  while (Date.now() < deadline) {
    const main = await page.evaluate(MAIN_TEXT_EXPR).catch(() => undefined);
    if (main === null) break;
    if (main) {
      chars = main.chars;
      if (chars >= MAIN_MIN_CHARS || !main.grows) break;
    }
    waited = true;
    await sleep(300);
  }
  if (waited) await waitForSettle(page, 1000);
  return chars;
}

// Text of the frames of other sites, which the page cannot read: only of the ones big enough to be the content, and not of
// consent boxes, captchas and advertising.
async function otherFramesText(page) {
  const parts = [];
  for (const frame of page.frames().slice(1, 15)) {
    if (APART_FRAME.test(frame.url())) continue;
    const text = await withTimeout(frame.evaluate(() => {
      let own = false;
      try { own = !!window.parent.document; } catch {}
      if (own || innerWidth * innerHeight < 20000) return '';
      const t = (document.body?.innerText || '').trim();
      return /cookie|consent|privacy/i.test(t.slice(0, 300)) && t.length <= 6000 && document.querySelector('button, [role="button"], input') ? '' : t;
    }), 3000, 'frame').catch(() => '');
    if (text) parts.push(text);
  }
  return parts.join('\n\n');
}

// Markdown through markitdown (Python). The HTML goes on stdin: execFile has no "input" option,
// so it used to wait for stdin until its timeout. Missing markitdown → null (caller falls back).
function runMarkitdown(html, timeoutMs = 45000) {
  return new Promise((resolve) => {
    let out = '';
    let done = false;
    const finish = (v) => { if (!done) { done = true; clearTimeout(timer); resolve(v); } };
    let child;
    try {
      child = spawn('markitdown', ['-x', 'html'], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    } catch { return resolve(null); }
    const timer = setTimeout(() => { try { child.kill(); } catch {} finish(null); }, timeoutMs);
    child.on('error', () => finish(null));
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (d) => { out += d; });
    child.on('close', (code) => finish(code === 0 && out.trim() ? out : null));
    child.stdin.on('error', () => {});
    child.stdin.end(html);
  });
}

let _readabilityJs = null;
function readabilityJs() {
  if (_readabilityJs === null) {
    try {
      _readabilityJs = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'camofox', 'Readability.js'), 'utf8');
    } catch { _readabilityJs = ''; }
  }
  return _readabilityJs;
}

// Same extraction as Camofox (Mozilla Readability), so both tools return comparable text.
async function extractReadability(page) {
  const js = readabilityJs();
  if (!js) return null;
  const expr =
    "try { if (window.trustedTypes && !trustedTypes.defaultPolicy) trustedTypes.createPolicy('default', { createHTML: (s) => s }); } catch (e) {}\n" +
    js +
    `;(() => { const a = new Readability(${CLEAN_CLONE_EXPR}, { serializer: (el) => el }).parse(); const t = a && a.content ? ${ARTICLE_TEXT_FN}(${RESTORE_TABLES_FN}(a.content)) : null; const add = (x) => ${ADD_PANELS_FN}(${ADD_LEAD_FN}(x, a?.content)); const fuller = t && t.text ? ${FULLER_TEXT_FN}(a.content) : null; if (fuller) fuller.text = add(fuller.text);` +
    ' return t && t.text ? { title: a.title || null, text: fuller ? t.text : add(t.text), own: t.own, fuller, publishedTime: a.publishedTime || null, byline: a.byline || null } : null; })()';
  try { return await page.evaluate(expr); } catch { return null; }
}

// --expr: same conversion as Camofox (element → text, object → JSON).
async function evalExpr(page, expr) {
  const v = await page.evaluate(domToText(expr));
  if (v === undefined || v === null) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  try { return JSON.stringify(v); } catch { return String(v); }
}

// A block or challenge page is shorter than this.
const SHORT_PAGE_CHARS = 3000;

// Text a page must already show for a navigation timeout to be read as a partial load.
const PARTIAL_MIN_CHARS = 200;

async function pageText(page) {
  return page.evaluate(() => document.body?.innerText || '').catch(() => '');
}

// A URL that Chromium downloads instead of showing (application/octet-stream, "attachment"...) can still be
// a text file: JSON, CSV, a list. Bigger files are not read.
const FILE_MAX_BYTES = 5 * 1024 * 1024;

// Text of a downloaded file, or null when it is binary.
function fileText(buf, contentType) {
  if (buf.subarray(0, 5).toString('latin1') === '%PDF-') return null;
  const decode = (enc, fatal) => { try { return new TextDecoder(enc, { fatal }).decode(buf); } catch { return null; } };
  const bom = buf[0] === 0xff && buf[1] === 0xfe ? 'utf-16le' : buf[0] === 0xfe && buf[1] === 0xff ? 'utf-16be' : null;
  const charset = /charset=["']?([\w-]+)/i.exec(contentType || '')?.[1];
  const text = (bom && decode(bom, false)) ?? decode('utf-8', true) ?? (charset && decode(charset, false)) ?? decode('windows-1252', false);
  // Control characters other than tab, newlines, form feed and escape: not a text.
  return text === null || /[\x00-\x08\x0b\x0e-\x1a\x1c-\x1f]/.test(text) ? null : text;
}

// A feed, a sitemap or another XML: { text, title }, or null when the page is not XML. The source of XML with a
// syntax error comes from the response, because the page only has what precedes the error.
async function readXml(page, response) {
  const read = (raw) => page.evaluate(`${XML_PAGE_FN}(${raw === undefined ? '' : JSON.stringify(raw)})`).catch(() => null);
  const xml = await read();
  if (!xml?.malformed) return xml;
  const body = await withTimeout(Promise.resolve(response?.body?.()), 5000, 'body').catch(() => null);
  const raw = body && fileText(body, response.headers()['content-type']);
  return raw ? read(raw) : null;
}

// Opens the text of the downloaded file in the page, at its own URL and without a second request to the
// site: from here on it is read like any other page, --expr included. Returns the new response.
async function openDownloadedText(page, downloading, docResponse, timeoutMs) {
  const why = (detail) => new Error(`file download: the site sends this URL as a file, not as a page (${detail})`);
  const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;
  // The event comes just after goto() has failed.
  const download = await withTimeout(downloading, 5000, 'download').catch(() => null);
  if (!download) throw why('it could not be saved');
  const name = download.suggestedFilename();
  const headers = docResponse?.headers?.() || {};
  const tooBig = (n) => why(`${name}, ${mb(n)}: files over ${mb(FILE_MAX_BYTES)} are not read`);
  try {
    const declared = Number(headers['content-length']);
    if (declared > FILE_MAX_BYTES) throw tooBig(declared);
    const path = await withTimeout(download.path(), timeoutMs, 'download').catch((err) => {
      throw why(`${name}: ${String(err?.message || err).split('\n')[0]}`);
    });
    const { size } = await stat(path);
    if (size > FILE_MAX_BYTES) throw tooBig(size);
    const text = fileText(await readFile(path), headers['content-type']);
    if (text === null) throw why(`${name}, ${size} bytes: not a text file`);
    const serve = (route) => (route.request().isNavigationRequest()
      ? route.fulfill({
        status: docResponse?.status?.() ?? 200,
        headers: { 'content-type': 'text/plain; charset=utf-8', 'x-content-type-options': 'nosniff' },
        body: text,
      })
      : route.abort());
    await page.route('**/*', serve);
    return await page.goto(download.url(), { waitUntil: 'domcontentloaded', timeout: 15000 });
  } finally {
    // Stops a download still running (too big or too slow); a finished one is not affected.
    await withTimeout(download.cancel(), 2000, 'cancel').catch(() => {});
  }
}

// Loads one URL in an existing context and returns the result object.
async function fetchInContext(context, url, opts, existingPage = null) {
  if (!opts.unsafe) {
    const urlCheck = await validateUrlWithDns(url);
    if (!urlCheck.valid) throw new Error(`URL blocked: ${urlCheck.reason}`);
  }
  const start = Date.now();
  const page = existingPage || await context.newPage();
  try {
    // domcontentloaded, then networkidle for at most 5s: many sites (analytics, websockets) never
    // reach networkidle, and waiting for it on goto() used to cost the whole timeout plus a reload.
    // The main document's response, kept in case goto() times out (it then returns nothing).
    let docResponse = null;
    const onResponse = (r) => {
      try { if (r.request().isNavigationRequest() && r.frame() === page.mainFrame()) docResponse = r; } catch {}
    };
    page.on('response', onResponse);
    // Resolves only if the URL turns out to be a file to download.
    const downloading = new Promise((resolve) => { page.once('download', resolve); });
    let navResponse;
    let partialLoad = false;
    let downloaded = false;
    try {
      navResponse = await withTimeout(
        page.goto(url, { waitUntil: 'domcontentloaded', timeout: opts.timeout }),
        opts.timeout + 2000,
        'navigation'
      );
    } catch (err) {
      // Heavy pages can show their whole text long before "domcontentloaded" fires (a slow
      // deferred script holds it): when the page already has text, read it instead of failing.
      const message = String(err?.message || err);
      if (/Download is starting/.test(message)) {
        navResponse = await openDownloadedText(page, downloading, docResponse, Math.max(5000, opts.timeout - (Date.now() - start)));
        downloaded = true;
      } else {
        if (!/timeout|timed out/i.test(message)) throw err;
        const loaded = await withTimeout(pageText(page), 5000, 'text').catch(() => '');
        if (loaded.trim().length < PARTIAL_MIN_CHARS) throw err;
        partialLoad = true;
        navResponse = docResponse;
      }
    } finally {
      page.off('response', onResponse);
    }
    const redirect = opts.unsafe ? null : await blockedRedirect(url, page.url());
    if (redirect) throw new Error(redirect);
    // An image, a video or a sound has no text to wait for, a text file is complete as soon as it opens.
    const kind = await page.evaluate(PAGE_KIND_EXPR).catch(() => null);
    if (kind?.media) {
      return { url: page.url(), title: '', content: '', format: opts.format, httpStatus: navResponse?.status?.() ?? null, media: kind.media, chars: 0, challenge: null, retries: 0, elapsedMs: Date.now() - start };
    }
    if (!partialLoad && !kind?.text) await page.waitForLoadState('networkidle', { timeout: Math.min(5000, opts.timeout) }).catch(() => {});

    const challenge = await waitForChallenge(page, 20000, navResponse);

    await waitForSettle(page, opts.wait);

    // Anubis verification, cookie page of Google/YouTube: the real page is waited for.
    const passed = await passInterstitial((e) => withTimeout(page.evaluate(e), 5000, 'evaluate'), () => waitForSettle(page, 2000), 25000);
    if (passed) process.stderr.write(JSON.stringify({ interstitial: passed.type, passed: passed.passed }) + '\n');

    // An error page is short and stays so.
    let mainChars = null;
    if (!kind?.text && (passed?.passed || !(navResponse?.status?.() >= 400))) mainChars = await waitForPageText(page, MAIN_WAIT_MS);
    // What is on the page can still be replaced: it is read when the page has stopped working.
    const calm = mainChars === null || partialLoad || await waitForCalm((e) => withTimeout(page.evaluate(e), CALM_MAX_MS, 'evaluate'));

    if (opts.scroll) {
      let prev = 0;
      for (let i = 0; i < 5; i++) {
        const h = await page.evaluate(() => { window.scrollTo(0, document.body.scrollHeight); return document.body.scrollHeight; });
        if (h === prev) break;
        prev = h;
        await sleep(1500);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
    }

    const finalUrl = typeof page.url === 'function' ? page.url() : page.url;
    let format = opts.format;
    const xml = opts.expr || format === 'readability' || format === 'text' ? await readXml(page, navResponse) : null;
    const title = xml?.title || await page.title().catch(() => '');

    let content;
    let exprError = null;
    const meta = {};
    // The tables that draw only the rows in view become whole tables, before the text is read.
    const tables = tableReader((e) => withTimeout(page.evaluate(e), 25000, 'tables').catch(() => null));
    if (!opts.expr && !xml && !kind?.text && format !== 'html') await tables.draw();
    if (opts.expr) {
      format = 'expr';
      try { content = await evalExpr(page, opts.expr); } catch (e) { content = ''; exprError = String(e?.message || e).split('\n')[0]; }
    } else if (xml) {
      content = xml.text;
      format = 'text';
    } else if (format === 'html') {
      content = await page.content();
    } else if (format === 'markdown') {
      content = await runMarkitdown(await page.content());
      if (content === null) { content = await pageText(page); format = 'text'; }
    } else if (format === 'readability' && kind?.text) {
      content = await pageText(page);
      format = 'text';
    } else if (format === 'readability') {
      let art = await extractReadability(page);
      // Added while the page was being read, by a page that was still drawing itself: it is read again.
      for (let i = 0; i < 2 && await tables.draw(); i++) art = await extractReadability(page);
      // Page metadata (meta tags, JSON-LD): kept even when the plain text is used instead.
      if (art?.publishedTime) meta.publishedTime = art.publishedTime;
      if (art?.byline) meta.byline = art.byline;
      const text = await page.evaluate(`${ADD_PANELS_FN}(${PAGE_TEXT_EXPR}.text)`).catch(() => '');
      // Readability that kept less than 1000 useful characters (no links, no hidden text) and less than a
      // third of the page usually picked the wrong block.
      const size = (t) => t.replace(/\s+/g, ' ').trim().length;
      if (art?.text && (art.own >= 1000 || art.own * 3 >= size(text))) {
        // Paragraphs of the article missing from it: the text that holds them all is used.
        content = art.fuller?.text || art.text;
        if (art.fuller) format = 'text';
      } else {
        content = text;
        format = 'text';
      }
      // Little text in the page itself: the content can be in web components or in frames.
      if (content.trim().length < MAIN_MIN_CHARS) {
        const embedded = [await page.evaluate(EMBEDDED_TEXT_EXPR).catch(() => ''), await otherFramesText(page)].filter(Boolean).join('\n\n');
        if (embedded) {
          content = [text.trim(), embedded].filter(Boolean).join('\n\n');
          format = 'text';
        }
      }
      // Their text is read by smart-extract.mjs, see lib/frames.mjs.
      const frames = await page.evaluate(FRAMES_EXPR).catch(() => []);
      if (frames.length) meta.frames = frames;
    } else {
      content = await pageText(page);
    }
    if (tables.missing()) meta.cutTables = tables.missing();
    if (!calm) meta.changing = true;

    const interstitial = passed && !passed.passed && !INCOMPLETE[passed.type] ? passed.type : null;
    // After an intermediate page the first response says nothing about the page that was read.
    const firstStatus = navResponse?.status?.() ?? null;
    const httpStatus = !passed?.passed ? firstStatus : passed.httpStatus ?? (INCOMPLETE[passed.type] ? firstStatus : null);
    // With an HTTP error, or an expression, the length of the whole page tells a block page (short) from real content.
    const whole = httpStatus >= 400 || opts.expr ? (await withTimeout(pageText(page), 5000, 'text').catch(() => '')).trim() : null;

    return {
      url: finalUrl,
      title,
      content: truncate(content, opts.maxChars),
      format,
      httpStatus,
      ...(whole !== null ? { pageChars: whole.length } : {}),
      ...(opts.expr && whole.length < SHORT_PAGE_CHARS ? { shortPage: whole } : {}),
      ...(kind?.text ? { textFile: true } : {}),
      ...(mainChars !== null && mainChars < ONLY_MENU_CHARS ? { onlyMenu: mainChars } : {}),
      // Chromium shows a PDF in a plugin the page text cannot reach: the caller can say so.
      ...(/application\/pdf/i.test(navResponse?.headers?.()?.['content-type'] || '') ? { pdf: true } : {}),
      chars: (content || '').length,
      challenge: challenge.detected ? { strategy: challenge.strategy } : null,
      challengeResolved: challenge.resolved,
      ...(interstitial ? { interstitial } : {}),
      ...(opts.expr && !String(content || '').trim() ? { exprEmpty: true } : {}),
      ...(exprError ? { exprError } : {}),
      ...meta,
      ...(partialLoad ? { partialLoad: true } : {}),
      ...(downloaded ? { download: true } : {}),
      ...(xml ? { xml: true } : {}),
      retries: 0,
      elapsedMs: Date.now() - start,
    };
  } finally {
    if (!existingPage) await page.close().catch(() => {});
  }
}

// Single URL with --session / --persistent: profile on disk, as before.
async function fetchWithProfile(url, opts) {
  const { launchPersistentContext } = await getCloak();
  const launchOpts = launchOptions(opts);
  if (!opts.unsafe) {
    const urlCheck = await validateUrlWithDns(url);
    if (!urlCheck.valid) throw new Error(`URL blocked: ${urlCheck.reason}`);
  }
  let session = null;
  let context = null;
  try {
    let userDataDir = opts.persistent;
    if (!userDataDir) {
      session = await acquireSession(url);
      process.stderr.write(JSON.stringify({ session: 'acquired', origin: session.origin, userDataDir: session.userDataDir }) + '\n');
      userDataDir = session.userDataDir;
    }
    context = await launchPersistentContext({ userDataDir, ...launchOpts });
    const page = context.pages()[0] || await context.newPage();
    const result = await fetchInContext(context, url, opts, page);
    if (session) result.sessionOrigin = session.origin;
    return result;
  } finally {
    if (context) await context.close().catch(() => {});
    if (session) await session.release().catch(() => {
      process.stderr.write(JSON.stringify({ warning: 'Failed to release session lock' }) + '\n');
    });
  }
}

// One URL with retries, in a fresh context of the shared browser.
async function fetchWithRetry(getBrowser, url, opts, limiter) {
  const maxRetries = Math.max(0, opts.retry || 0);
  let lastErr;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (attempt > 0) {
      process.stderr.write(JSON.stringify({ retry: attempt, max: maxRetries, url }) + '\n');
      await sleep(2000 * attempt);
    }
    if (limiter) await limiter.acquire();
    let context = null;
    try {
      let result;
      if (opts.persistent || opts.useSession) {
        result = await fetchWithProfile(url, opts);
      } else {
        const browser = await getBrowser();
        context = await browser.newContext();
        result = await fetchInContext(context, url, opts);
      }
      result.retries = attempt;
      return result;
    } catch (err) {
      if (err?.name === 'CloakBrowserLicenseError') throw err;
      lastErr = err;
    } finally {
      if (context) await context.close().catch(() => {});
    }
  }
  throw lastErr;
}

// On a pipe a long output is written in pieces: process.exit() before the last one would cut the JSON.
function printJson(obj) {
  return new Promise((resolve) => { process.stdout.write(JSON.stringify(obj) + '\n', () => resolve()); });
}

async function main() {
  const opts = parseArgs();
  const limiter = opts.noRateLimit ? null : new RateLimiter();

  let browserPromise = null;
  const getBrowser = async () => {
    if (!browserPromise) {
      const { launch } = await getCloak();
      browserPromise = launch(launchOptions(opts));
    }
    return browserPromise;
  };
  const closeBrowser = async () => {
    if (browserPromise) await (await browserPromise.catch(() => null))?.close().catch(() => {});
  };
  const onSignal = async () => { await closeBrowser(); process.exit(130); };
  process.on('SIGTERM', onSignal);
  process.on('SIGINT', onSignal);

  const errorObj = (err) => {
    // Playwright adds its log, with terminal colors, after the first line.
    const message = String(err?.message || err).split('\n')[0].replace(/\x1b\[[\d;]*m/g, '');
    const o = { error: /ERR_INVALID_AUTH_CREDENTIALS/.test(message) ? 'the site asks for a user name and password (HTTP authentication)' : message };
    if (opts.verbose) o.stack = err?.stack;
    return o;
  };

  if (opts.urls.length === 1) {
    try {
      const result = await fetchWithRetry(getBrowser, opts.urls[0], opts, limiter);
      await printJson(result);
      await closeBrowser();
      process.exit(0);
    } catch (err) {
      await closeBrowser();
      if (err?.name === 'CloakBrowserLicenseError') {
        process.stderr.write(JSON.stringify({ error: err.message, license: true }) + '\n');
        process.exit(2);
      }
      process.stderr.write(JSON.stringify(errorObj(err)) + '\n');
      process.exit(1);
    }
  }

  const results = new Array(opts.urls.length);
  let next = 0;
  const worker = async () => {
    while (next < opts.urls.length) {
      const i = next++;
      const url = opts.urls[i];
      try {
        results[i] = await fetchWithRetry(getBrowser, url, opts, limiter);
      } catch (err) {
        results[i] = { url, ...errorObj(err) };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(opts.concurrency, opts.urls.length) }, worker));
  await closeBrowser();
  await printJson({ results });
  process.exit(results.some(r => !r.error) ? 0 : 1);
}

main();
