#!/usr/bin/env node

import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { splitEquals, unknownOption, wholeNumber, withScheme } from './lib/args.mjs';
import { eventSince, lockedByOthers, RUN_ID, serviceKey } from './lib/coordination.mjs';
import { interstitialReason } from './lib/interstitial.mjs';
import { snapshotToText } from './lib/snapshot-text.mjs';
import { blockedUrl } from './cloak/lib/url-validation.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const activeChildren = new Set();

// The skill root is the parent of scripts/ (or BROWSER_SEARCH_HOME): no machine-specific paths.
const skillDir = process.env.BROWSER_SEARCH_HOME || dirname(SCRIPT_DIR);
const SCRIPTS = join(skillDir, 'scripts');
const CAMOFOX = join(SCRIPTS, 'camofox', 'camofox.mjs');
const CLOAK = join(SCRIPTS, 'cloak', 'cloak-fetch.mjs');

let VERSION = '0.0.0';
try {
  VERSION = JSON.parse(readFileSync(join(skillDir, 'package.json'), 'utf-8')).version || VERSION;
} catch {}

function help() {
  process.stderr.write(`smart-extract v${VERSION} — content extraction, Camofox first, CloakBrowser when needed

USAGE:
  smart-extract.mjs <url1> [url2 ...] [--expr "<js>"] [options]
  smart-extract.mjs --fallback <url1> [url2 ...] [options]     (CloakBrowser only)

OPTIONS:
  --expr "<js>"         Evaluate a JS expression on each page instead of reading it.
                        DOM element → its text; object → JSON; string/number → as is.
  --min-chars <n>       Minimum characters for a valid page (default: 300, not with --expr).
  --max-chars <n>       Cut each content to n characters (default: 0 = no limit).
  --max-total <n>       Keep the whole output within n bytes (default: 0 = no limit): the short
                        pages stay whole, the long ones are cut to share the rest.
  --concurrency <n>     Camofox URLs processed at once (default: 1). Experimental: several
                        tabs loading together can crash Camofox on low-end hardware.
                        CloakBrowser always loads up to 2 pages at once.
  --no-escalate         Do not retry failed URLs with CloakBrowser.
  --wait <ms>           Max extra wait for JS rendering in CloakBrowser (default: 2000).
  --timeout <ms>        Per-URL timeout budget (default: 60000). CloakBrowser gets half
                        of it to load each page; a page still loading by then is read
                        anyway if it already shows text ("partialLoad": true).
  --verbose             Diagnostic logs on stderr.

BEHAVIOR:
  - Every URL goes through Camofox (readability → rendered text → snapshot, one page load).
    A PDF is read from the browser's PDF viewer, every page (source "camofox-pdf"). With --expr the
    page holds only that text: use document.body.innerText, a PDF has no elements to select.
  - A feed (RSS, Atom), a sitemap or another XML is returned as its source (source "camofox-xml"). With --expr
    document.body.innerText holds that source and the selectors find the XML elements (item, entry, loc...).
  - Every URL that fails is retried automatically with CloakBrowser, all in one browser.
    HTTP 403, 429 or 503 with a short page is a failure too: it is a challenge or a block page.
    The Anubis verification and the cookie page of YouTube/Google are passed (cookies refused) before reading.
    With --expr only URLs that look blocked (HTTP >= 400, error page, page not loaded)
    are retried, and CloakBrowser evaluates the same expression. On a loaded page null or
    '' is a failure (check the selector); an empty list is a valid result with a "warning".
  - Camofox is checked before the first URL (a test tab must open). If it does not
    respond, or a URL times out and the check then fails, the remaining URLs go straight
    to CloakBrowser ("warnings" in the output says so).
  - Output: JSON, one entry per URL in "results", in the order given.
`);
  process.exit(2);
}

let VERBOSE = false;
function log(msg) {
  if (VERBOSE) process.stderr.write(`[smart-extract] ${msg}\n`);
}

function run(cmd, args, opts = {}) {
  const timeout = opts.timeout || 30000;
  // This run and the processes it starts are one user of Camofox (see lib/coordination.mjs).
  const env = { ...process.env, BROWSER_SEARCH_RUN_ID: RUN_ID, ...(opts.env || {}) };
  // camofox.mjs stops by itself (closing its tabs) before the kill would hit it: deadline, then up to
  // 6s for a tab still being created (to close it, not leave it open) and 3s to close the tabs.
  if (cmd === CAMOFOX) {
    const margin = timeout >= 20000 ? 10000 : 3000;
    env.CAMOFOX_DEADLINE_MS = String(Math.max(timeout - margin, 2000));
    env.CAMOFOX_DEADLINE_GRACE_MS = String(margin === 10000 ? 6000 : 0);
  }
  const start = Date.now();
  return new Promise((resolve) => {
    const child = execFile(process.execPath, [cmd, ...args], {
      maxBuffer: 50 * 1024 * 1024,
      timeout,
      env,
      windowsHide: true,
    }, (err, stdout, stderr) => {
      activeChildren.delete(child);
      const res = { exitCode: err ? (err.code || 1) : 0, elapsedMs: Date.now() - start, data: null, failed: false, reason: null };
      if (err && err.killed) res.killed = true;
      if (stdout) {
        try { res.data = JSON.parse(stdout); } catch { res.parseError = stdout.trim().slice(0, 500); }
      }
      res.stderr = (stderr || '').trim().slice(-1000) || null;
      if (VERBOSE && stderr) process.stderr.write(stderr);
      if (!res.data || res.data.error || res.data.ok === false) {
        res.failed = true;
        // An uncaught exception prints only on stderr: its "Error: ..." line says more than the exit code.
        const thrown = res.stderr?.match(/^\w*Error: (.+)$/m)?.[1];
        res.reason = res.data?.error || res.parseError || (res.killed ? `timeout after ${timeout} ms` : (thrown ? thrown.slice(0, 500) : `exit ${res.exitCode}`));
      }
      resolve(res);
    });
    activeChildren.add(child);
    child.on('error', (e) => {
      activeChildren.delete(child);
      resolve({ exitCode: -1, elapsedMs: Date.now() - start, data: null, failed: true, reason: e.message, stderr: e.message });
    });
  });
}

function isEmptyResult(v) {
  if (v == null) return true;
  if (typeof v === 'string' && v.trim() === '') return true;
  if (Array.isArray(v) && v.length === 0) return true;
  if (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0) return true;
  return false;
}

// An empty list or object (also as a JSON string): the expression ran and found zero elements. Unlike
// null or '' it can be the right answer, e.g. an API with no results.
function isEmptyList(v) {
  if (typeof v === 'string') return ['[]', '{}'].includes(v.trim());
  return v != null && typeof v === 'object' && Object.keys(v).length === 0;
}

const EMPTY_LIST_WARNING = 'the expression returned an empty list (0 elements): normal if the page or API has no results; if you expected some, check the selector, or the elements may need a login or a consent click';

// A PDF has no page elements: with --expr the page holds only the text of the document.
const PDF_EXPR_HINT = 'this URL is a PDF: the expression sees only its text (document.body.innerText, all pages), there are no elements or links to select';

function smartStringify(v) {
  if (v == null) return null;
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (typeof v === 'object') {
    if (v.nodeType === 1) return v.textContent?.trim() || v.innerText?.trim() || '';
    try { return JSON.stringify(v); } catch { return String(v); }
  }
  return String(v);
}

function isSuspiciouslyShort(content) {
  if (!content) return true;
  const t = content.trim();
  return t.length < 3 || ['{}', '[]', 'null', 'undefined'].includes(t);
}

// Phrases of block/error pages. Only checked on the text of a short page (< 500 chars).
const ERROR_PATTERNS = [
  'access denied', 'accesso negato',
  '403 forbidden', 'errore 403', 'error 403',
  'you don\'t have permission', 'non hai i permessi',
  'reference #',
  'too many requests', 'troppe richieste',
  'please enable javascript', 'attiva javascript',
  'sorry, you have been blocked', 'you have been blocked',
  'verify you are human', 'checking your browser',
];

// Anti-bot interstitials (Cloudflare, DataDome, PerimeterX...): longer than plain error pages,
// so they are checked up to 3000 chars.
const CHALLENGE_PATTERNS = [
  'verifies you are not a bot', 'verify you are not a bot',
  'checking if the site connection is secure', 'just a moment...', 'please complete the security check',
  'additional verification required', 'press & hold', 'are you a robot', 'ddos protection by',
];

// Sentences that only the wall itself has.
const WALL_PATTERNS = [
  'performing security verification', 'enable javascript and cookies to continue', 'attention required! | cloudflare', 'captcha-delivery.com',
  // Reddit: bot wall and cookie wall shown instead of the content
  'but not for bots', 'let us know your cookie preferences', 'comunicaci le tue preferenze sui cookie',
];

// A short article can quote those phrases (a page on CAPTCHAs, on an HTTP status). A wall talks of nothing else: without
// the sentences on checks, blocks and connections nearly nothing is left of it.
const WALL_WORDS = /\bbots?\b|captcha|robot|human|verif|secur|sicurezza|javascript|cookie|block|blocc|denied|negato|permission|permess|reference|ray id|challenge|access|connection|browser|request|richiest|enable|attiva|forbidden|incident|support|network|account|log in/i;
const OWN_TEXT_MIN_CHARS = 300;

function hasOwnText(text) {
  const own = text.split(/(?<=[.!?…])\s+|\n+/).filter((s) => !WALL_WORDS.test(s)).join(' ');
  return own.replace(/\s+/g, ' ').trim().length >= OWN_TEXT_MIN_CHARS;
}

// text: the text of the page, never the value of an expression, which can say anything ("429 Too Many Requests" is the
// title of a page on that status).
function isErrorPage(text) {
  if (!text || typeof text !== 'string') return false;
  const lower = text.trim().toLowerCase();
  if (lower.length >= 3000) return false;
  if (WALL_PATTERNS.some((p) => lower.includes(p))) return true;
  const said = CHALLENGE_PATTERNS.some((p) => lower.includes(p)) || (lower.length < 500 && ERROR_PATTERNS.some((p) => lower.includes(p)));
  return said && !hasOwnText(text);
}

// Statuses of the anti-bot blocks. With one of these a short page is the challenge or the block page, in any
// language and wording. A long one can be the real content: some sites send it with a wrong status, and the
// status stays 403 when the challenge was passed after the page opened.
// 401 and 407 are the page that asks for a login; some anti-bot services use 401 too.
const BLOCK_STATUS = new Set([401, 403, 407, 429, 503]);
const BLOCK_PAGE_MAX_CHARS = 3000;

function blockReason(httpStatus, pageChars) {
  if (!BLOCK_STATUS.has(httpStatus) || !(pageChars < BLOCK_PAGE_MAX_CHARS)) return null;
  const what = httpStatus === 401 || httpStatus === 407 ? 'the site asks for a login, or blocks bots' : 'an anti-bot challenge or a block page';
  return `HTTP ${httpStatus} with a short page (${pageChars} chars): ${what}, not the content`;
}

// text: the whole text of a page shorter than 3000 characters, when it is known.
function wallReason(text) {
  return isErrorPage(text) ? `error or challenge page detected (${text.trim().length} chars)` : null;
}

// Opening words of cookie/consent banners, for the banners that were not recognized in the page. A short
// content that starts with them is the banner alone, unless the page is itself a cookie or privacy policy.
const CONSENT_START = /we value your privacy|abbiamo a cuore la tua privacy|partners?\b.{0,80}(store and\/or access|archiviamo e\/o accediamo)|\bnoi e terze parti selezionate utilizziamo cookie/i;
const POLICY_URL = /privacy|cookie|consent|gdpr/i;

function isConsentOnly(text, url) {
  if (POLICY_URL.test(url || '')) return false;
  const t = String(text).replace(/\s+/g, ' ').trim();
  return t.length < 3000 && CONSENT_START.test(t.slice(0, 250));
}

function isPoorContent(text, minChars, url) {
  if (isEmptyResult(text)) return 'empty result';
  if (isConsentOnly(text, url)) return 'only the cookie/consent banner was read, not the page';
  if (isErrorPage(text)) return `error or challenge page detected (${text.trim().length} chars)`;
  if (typeof text === 'string' && text.trim().length < minChars) return `content too short (${text.trim().length} < ${minChars} chars)`;
  return null;
}

// An error of the command: nothing is read, and the error says what to correct.
function argError(error) {
  process.stdout.write(JSON.stringify({ version: VERSION, ok: false, error: `No page was read: ${error}. Correct it and run the command again.` }) + '\n');
  process.exit(1);
}

function toInt(args, flag, def, unit) {
  if (!args.includes(flag)) return def;
  const { value, error } = wholeNumber(flag, args[args.indexOf(flag) + 1], unit);
  if (error) argError(error);
  return value;
}

const VALUE_FLAGS = new Set(['--expr', '--min-chars', '--max-chars', '--max-total', '--concurrency', '--wait', '--timeout']);
const SWITCHES = ['--no-escalate', '--fallback', '--verbose', '--help'];

function parseArgs() {
  const all = splitEquals(process.argv.slice(2));
  if (all.includes('--help') || all.length === 0) help();

  const exprIdx = all.indexOf('--expr');
  const urls = [];
  for (let i = 0; i < all.length; i++) {
    if (VALUE_FLAGS.has(all[i])) { i++; continue; }
    if (SWITCHES.includes(all[i])) continue;
    if (/^--?[a-z]/i.test(all[i])) argError(unknownOption(all[i], [...VALUE_FLAGS, ...SWITCHES]));
    urls.push(withScheme(all[i]));
  }
  if (exprIdx >= 0 && !all[exprIdx + 1]?.trim()) argError('--expr needs an expression');
  const timeout = toInt(all, '--timeout', 60000, 'milliseconds');
  if (timeout < 1000) argError(`--timeout is in milliseconds: ${timeout} seconds are ${timeout * 1000}`);
  const maxTotal = toInt(all, '--max-total', 0, 'bytes');
  if (maxTotal > 0 && maxTotal < 1000) argError(`--max-total is in bytes, for all the pages together: ${maxTotal} leave no room for them (e.g. --max-total 28000)`);
  if (!urls.length) { process.stderr.write('[smart-extract] at least one http(s) URL is required\n'); help(); }

  return {
    urls,
    expr: exprIdx >= 0 && exprIdx + 1 < all.length ? all[exprIdx + 1] : null,
    fallback: all.includes('--fallback'),
    escalate: !all.includes('--no-escalate'),
    minChars: toInt(all, '--min-chars', 300),
    maxChars: toInt(all, '--max-chars', 0),
    maxTotal,
    concurrency: Math.max(1, toInt(all, '--concurrency', 1)),
    wait: toInt(all, '--wait', 2000, 'milliseconds'),
    timeout: Math.max(10000, timeout),
    verbose: all.includes('--verbose'),
  };
}

// ── Images, videos, sounds ───────────────────────────────────────────────────

function mediaReason(type) {
  const kind = type.split('/')[0];
  return kind === 'image'
    ? `image file (${type}): there is no text to read; to look at it save it with scripts/save-images.mjs`
    : `${kind} file (${type}): there is no text to read`;
}

// A browser waits for a video until the timeout. The extension alone proves nothing (many sites have pages that end in
// .jpg): the type is asked to the server, and without a clear answer the URL is read as usual.
const MEDIA_URL = /\.(png|jpe?g|gif|webp|avif|bmp|ico|tiff?|mp4|m4v|webm|mov|mkv|avi|mp3|m4a|wav|ogg|oga|ogv|flac|aac)$/i;

async function mediaType(url) {
  try {
    if (!MEDIA_URL.test(new URL(url).pathname)) return null;
    const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(5000) });
    const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    return res.ok && /^(image|video|audio)\/(?!svg)/.test(type) ? type : null;
  } catch { return null; }
}

function mediaResult(url, type, fields = {}) {
  return { url, ok: false, content: null, chars: 0, steps: [], ...fields, reason: mediaReason(type), final: true };
}

// ── Camofox ──────────────────────────────────────────────────────────────────

const CHILD_ENV = { CAMOFOX_SKIP_PREPARE: '1' };
const CAMOFOX_SERVICE = serviceKey('camofox', process.env.CAMOFOX_URL || 'http://localhost:9377');

// Another process repaired Camofox (or is doing it) while the page was being read: its tab was closed with
// all the others, so the failure says nothing about the page. An HTTP error is instead an answer of the site.
function lostToRepair(r, since) {
  return !r.ok && r.blocked && !(r.httpStatus >= 400)
    && (eventSince(`${CAMOFOX_SERVICE}-repair-start`, since, { othersOnly: true }) || lockedByOthers(`${CAMOFOX_SERVICE}-repair`));
}

// Camofox closed the tab while the page was being read: after 3 pages in a row that do not open (files to download, dead
// sites), also of other processes, it closes the whole session. This too says nothing about the page.
function lostTab(r) {
  return !r.ok && r.steps.some((s) => /\/tabs\/[\w-]+\/\S+ → (404|410|503) /.test(s.reason || ''));
}

function httpStatusOf(data) {
  const v = data?.httpStatus ?? data?.results?.[0]?.httpStatus;
  return typeof v === 'number' ? v : null;
}

// Publication date and author from the page metadata (meta tags, JSON-LD), when it has them.
function pageMeta(m) {
  const out = {};
  if (m?.publishedTime) out.publishedTime = m.publishedTime;
  if (m?.byline) out.byline = m.byline;
  return out;
}

function snapshotText(s) {
  if (!s) return null;
  return typeof s === 'string' ? s : (s.text || s.snapshot || JSON.stringify(s));
}

// Snapshot lines whose words are all in the consent banner are left out.
function withoutBanner(text, banner) {
  if (!text || !banner) return text;
  const flat = (t) => t.replace(/\s+/g, ' ').trim();
  const b = flat(banner);
  return text.split('\n').filter((line) => flat(line) && !b.includes(flat(line))).join('\n');
}

// Camofox stuck and the restart in camofox.mjs did not help: the remaining URLs skip Camofox.
let camofoxStuck = false;
let camofoxProbed = false;
const warnings = [];

function markCamofoxStuck(why) {
  if (camofoxStuck) return;
  camofoxStuck = true;
  warnings.push(`Camofox not responding (${why}): the remaining URLs were read with CloakBrowser only. Run 'camofox.mjs prepare' before the next call; if it keeps failing, restart the Camofox container.`);
  log(`Camofox stuck (${why}): skipping Camofox for the remaining URLs`);
}

// Camofox (Firefox) refuses a certificate it cannot verify, e.g. a site that does not send its
// intermediate certificate (Chromium fetches the missing one, Firefox does not). The raw 502 reads
// like a Camofox failure: say what it is. The URL is still retried with CloakBrowser.
function sslReason(reason) {
  const text = String(reason || '');
  if (!/ssl_error|SEC_ERROR|SSL_ERROR/.test(text)) return null;
  const code = text.match(/(?:SEC|SSL)_ERROR_[A-Z_]+/)?.[0] || 'ssl_error';
  return `site certificate not accepted by Camofox (${code}): the site likely sends an incomplete certificate chain; a problem of the site, not of Camofox`;
}

// camofox.mjs recognized a URL that the site sends as a file (e.g. JSON served as application/vnd.api+json).
function isFileDownload(reason) {
  return /^file download: /.test(reason || '');
}

// The browser said why the page did not open (name not found, connection refused...: see net-error.mjs).
function isNotReachable(reason) {
  return /^site not reachable: /.test(reason || '');
}

// The page redirects to this computer or to the local network (see url-validation.mjs): the other browser must not try.
function isUrlBlocked(reason) {
  return /^URL blocked: /.test(reason || '');
}

function isTimeoutStep(s) {
  return /timeout|timed out/i.test(s.reason || '');
}

function httpWarning(status) {
  return `HTTP ${status}: the content may be an error page or a challenge`;
}

function pdfInfo({ pages, pagesRead }) {
  return { pages, pagesRead, ...(pagesRead < pages ? { warning: `only the first ${pagesRead} of ${pages} pages were read (time limit)` } : {}) };
}

function finish(url, steps, start, ctx, fields) {
  const r = { url, ...fields, steps, elapsedMs: Date.now() - start };
  if (ctx.httpStatus !== null) {
    r.httpStatus = ctx.httpStatus;
    if (ctx.httpStatus >= 400) addWarning(r, httpWarning(ctx.httpStatus));
  }
  return r;
}

function addWarning(r, text) {
  r.warning = r.warning ? `${r.warning}; ${text}` : text;
}

function onlyMenuWarning(chars) {
  return `apart from menus, header and footer the page shows only ${chars} characters: its content may not have loaded (read it with --expr or camofox.mjs tab), or the page has nothing else`;
}

async function camofoxExpr(url, opts, ctx, steps, start) {
  const t = Math.min(opts.timeout, 30000);
  let emptyList = null;
  let exprError = null;
  const tryResult = (tool, res) => {
    const v = res.data?.result;
    if (!res.failed && isEmptyList(v)) {
      emptyList = smartStringify(v);
      steps.push({ tool, ok: false, reason: 'empty list (0 elements)', elapsedMs: res.elapsedMs });
      return null;
    }
    if (!res.failed) exprError = res.data.exprError || null;
    if (!res.failed && exprError) {
      steps.push({ tool, ok: false, reason: `expression failed: ${exprError}`, elapsedMs: res.elapsedMs });
      return null;
    }
    steps.push({ tool, ok: !res.failed && !isEmptyResult(v), reason: res.reason, elapsedMs: res.elapsedMs });
    if (res.failed || isEmptyResult(v)) return null;
    const str = smartStringify(v);
    if (isSuspiciouslyShort(str)) steps[steps.length - 1].warning = `suspiciously short result ('${str}'): the selector may be wrong`;
    return str;
  };

  // On a block page the expression can still return something (a title, a list of links): it is not the answer.
  const blockedPage = (tool, res, why) => {
    steps.push({ tool, ok: false, reason: why, elapsedMs: res.elapsedMs });
    const str = smartStringify(res.data?.result ?? null);
    return finish(url, steps, start, ctx, { ok: false, content: str, chars: str?.length || 0, source: tool, reason: why, blocked: true });
  };

  const s1 = await run(CAMOFOX, ['evaluate', url, opts.expr], { timeout: t, env: CHILD_ENV });
  const v1 = httpStatusOf(s1.data); if (v1 !== null) ctx.httpStatus = v1;
  // PDF: the expression ran on the text of the whole document. A second try would give the same result, and
  // CloakBrowser cannot read a PDF.
  if (s1.data?.pdf || s1.data?.pdfError) {
    const v = s1.data.result;
    const pdf = s1.data.pdf && pdfInfo(s1.data.pdf);
    const reason = s1.data.pdfError ? `PDF without readable text (${s1.data.pdfError})`
      : s1.data.exprError ? `expression failed; ${PDF_EXPR_HINT}`
      : isEmptyResult(v) && !isEmptyList(v) ? `expression returned nothing; ${PDF_EXPR_HINT}` : null;
    steps.push({ tool: 'camofox-evaluate', ok: !reason, reason, elapsedMs: s1.elapsedMs });
    const content = reason ? null : smartStringify(v);
    return finish(url, steps, start, ctx, {
      ok: !reason, content, chars: content?.length || 0, source: 'camofox-evaluate', ...(pdf ? { pdf } : {}),
      ...(reason ? { reason } : isEmptyList(v) ? { warning: `the expression returned an empty list (0 elements); ${PDF_EXPR_HINT}` } : {}),
    });
  }
  if (s1.data?.media) {
    steps.push({ tool: 'camofox-evaluate', ok: false, reason: mediaReason(s1.data.media), elapsedMs: s1.elapsedMs });
    return mediaResult(url, s1.data.media, { source: 'camofox', steps, elapsedMs: Date.now() - start });
  }
  // Only CloakBrowser can read the source of XML with a syntax error.
  if (s1.data?.xmlError) return blockedPage('camofox-evaluate', s1, s1.data.xmlError);
  const block1 = interstitialReason(s1.data?.interstitial) || blockReason(v1, s1.data?.pageChars) || wallReason(s1.data?.shortPage);
  if (block1) return blockedPage('camofox-evaluate', s1, block1);
  let str = tryResult('camofox-evaluate', s1);
  if (str !== null) return finish(url, steps, start, ctx, { ok: true, content: str, chars: str.length, source: 'camofox-evaluate' });

  // A file that Firefox downloads instead of showing, a refused address or a site that does not open (already tried
  // twice): another try would end the same way.
  if (isFileDownload(s1.reason) || isUrlBlocked(s1.reason) || isNotReachable(s1.reason)) {
    return finish(url, steps, start, ctx, { ok: false, content: null, chars: 0, source: 'camofox', reason: s1.reason, blocked: true });
  }

  // Second try in a tab left open for a moment, for pages that render late.
  let block2 = null;
  let failure = null; // of the commands, not of the expression
  const open = await run(CAMOFOX, ['tab', 'open', url, '--wait'], { timeout: t, env: CHILD_ENV });
  const v2 = httpStatusOf(open.data); if (v2 !== null) ctx.httpStatus = v2;
  const stuck2 = interstitialReason(open.data?.interstitial);
  if (stuck2) {
    await run(CAMOFOX, ['tab', 'close', open.data.tabId], { timeout: 5000, env: CHILD_ENV });
    return blockedPage('camofox-tab', open, stuck2);
  }
  if (open.data?.tabId) {
    const s2 = await run(CAMOFOX, ['tab', 'evaluate', open.data.tabId, opts.expr], { timeout: 15000, env: CHILD_ENV });
    s2.elapsedMs += open.elapsedMs;
    // The result counts only if the page is not a block or challenge page, also when it is served with HTTP 200.
    const page = await run(CAMOFOX, ['tab', 'evaluate', open.data.tabId, "document.body ? document.body.innerText.trim().slice(0, 3000) : ''"], { timeout: 5000, env: CHILD_ENV });
    if (typeof page.data?.result === 'string') block2 = blockReason(ctx.httpStatus, page.data.result.length) || wallReason(page.data.result);
    await run(CAMOFOX, ['tab', 'close', open.data.tabId], { timeout: 5000, env: CHILD_ENV });
    if (block2) return blockedPage('camofox-tab', s2, block2);
    if (s2.failed) failure = s2.reason;
    str = tryResult('camofox-tab', s2);
    if (str !== null) return finish(url, steps, start, ctx, { ok: true, content: str, chars: str.length, source: 'camofox-tab' });
  } else {
    failure = open.reason || 'tab open failed';
    steps.push({ tool: 'camofox-tab', ok: false, reason: failure, elapsedMs: open.elapsedMs });
  }
  const last = smartStringify(s1.data?.result ?? null);
  const loaded = ctx.httpStatus !== null && ctx.httpStatus < 400;
  if (loaded && emptyList !== null) {
    const step = steps.findLast((s) => s.reason === 'empty list (0 elements)');
    step.ok = true;
    return finish(url, steps, start, ctx, { ok: true, content: emptyList, chars: emptyList.length, source: step.tool, warning: EMPTY_LIST_WARNING });
  }
  const where = loaded ? 'a loaded page' : ctx.httpStatus !== null ? `a page with HTTP ${ctx.httpStatus}` : 'the page';
  return finish(url, steps, start, ctx, {
    ok: false, content: last, chars: last?.length || 0, source: 'camofox',
    reason: !loaded && failure ? failure
      : exprError ? `expression failed on ${where}: ${exprError}` : `expression returned nothing on ${where}: check the selector`,
    blocked: !loaded,
  });
}

async function camofoxRead(url, opts, ctx, steps, start) {
  // One page load: camofox.mjs readability also takes snapshot and rendered text in the same tab
  // when Readability is too poor.
  const s1 = await run(CAMOFOX, ['readability', url, '--min-chars', String(opts.minChars)], { timeout: Math.min(opts.timeout, 45000), env: CHILD_ENV });
  const v = httpStatusOf(s1.data); if (v !== null) ctx.httpStatus = v;
  const item = s1.data?.results?.[0] || null;
  const loadFailed = !item || !!item.error;
  steps.push({ tool: 'camofox-readability', ok: !s1.failed && !loadFailed, reason: s1.reason || item?.error || null, elapsedMs: s1.elapsedMs });
  if (item?.media) {
    Object.assign(steps[steps.length - 1], { ok: false, reason: mediaReason(item.media) });
    return mediaResult(url, item.media, { source: 'camofox', steps, elapsedMs: Date.now() - start });
  }

  const candidates = [];
  // PDF: the whole text read from the viewer, page by page (the other sources only see the first pages).
  if (item?.pdf?.text) {
    candidates.push({
      source: 'camofox-pdf', content: item.pdf.text, title: item.pdf.title || '',
      pdf: pdfInfo(item.pdf),
    });
  }
  if (item?.xml) candidates.push({ source: 'camofox-xml', content: item.xml.text, title: item.xml.title });
  if (item?.readability?.text) candidates.push({ source: 'camofox-readability', content: item.readability.text, title: item.readability.title || '' });
  const rendered = smartStringify(item?.renderedText);
  if (rendered) {
    const c = { source: 'camofox-render-text', content: rendered, title: item?.readability?.title || '' };
    // Readability kept a small block of a much longer page, or lost some paragraphs: the fuller text comes first.
    if (item?.partialReadability) candidates.unshift(c);
    else candidates.push(c);
  }
  // The snapshot comes last: it is the page without its layout. Only the snapshot sees the iframes, though:
  // it comes before the rendered text when most of the text of the page is there.
  const snap = snapshotToText(snapshotText(item?.snapshot));
  const snapText = withoutBanner(snap.text, item?.consentBanner);
  if (snapText) {
    const c = { source: 'camofox-snapshot', content: snapText, title: item?.readability?.title || '' };
    const i = candidates.findIndex((x) => x.source === 'camofox-render-text');
    if (i >= 0 && snap.iframeChars >= opts.minChars && snap.iframeChars > rendered.length) candidates.splice(i, 0, c);
    else candidates.push(c);
  }

  const title = candidates[0]?.title || '';
  const meta = pageMeta(item?.readability);
  let reason = s1.reason || item?.error || (item?.consentBanner ? 'only the cookie/consent banner was read, not the page' : 'no content');
  // Length of the whole page: an article can be a small part of it.
  const pageChars = item?.pageChars || rendered?.length || candidates[0]?.content.length || 0;
  const block = interstitialReason(item?.interstitial) || blockReason(ctx.httpStatus, pageChars);
  for (const c of candidates) {
    // XML and text files (JSON, CSV...) are read whole: a short one is just a short file.
    const min = (item.textFile || c.source === 'camofox-xml') && !(ctx.httpStatus >= 400) ? 1 : opts.minChars;
    const poor = (c.pdf ? null : block) || isPoorContent(c.content, min, url);
    if (!poor) {
      const r = finish(url, steps, start, ctx, { ok: true, content: c.content, chars: c.content.length, title, ...meta, source: c.source });
      if (c.pdf) r.pdf = c.pdf;
      if (item.onlyMenu !== undefined) {
        addWarning(r, onlyMenuWarning(item.onlyMenu));
        r.weak = true;
      }
      return r;
    }
    reason = poor;
  }
  if (item?.pdfError) reason = `PDF without readable text (${item.pdfError}); ${reason}`;
  // The page opened, but what was read is not good: the step says why the URL goes to CloakBrowser.
  const last = steps[steps.length - 1];
  if (last.ok) Object.assign(last, { ok: false, reason });
  const best = candidates.sort((a, b) => b.content.length - a.content.length)[0] || null;
  return finish(url, steps, start, ctx, {
    ok: false, content: best?.content || null, chars: best?.content.length || 0, title, source: best?.source || 'camofox',
    reason,
    blocked: loadFailed || !!item?.interstitial || (ctx.httpStatus !== null && ctx.httpStatus >= 400) || isErrorPage(best?.content),
  });
}

async function processCamofox(url, opts) {
  const start = Date.now();
  if (camofoxStuck) {
    return { url, ok: false, content: null, chars: 0, reason: 'Camofox stuck (restart failed), URL skipped', blocked: true, steps: [{ tool: 'camofox', ok: false, reason: 'skipped: Camofox stuck' }], elapsedMs: 0 };
  }
  const ctx = { httpStatus: null };
  const steps = [];
  const read = () => (opts.expr ? camofoxExpr(url, opts, ctx, steps, start) : camofoxRead(url, opts, ctx, steps, start));
  let r = await read();
  let lost = 0;
  const repaired = lostToRepair(r, start);
  if (repaired || lostTab(r)) {
    log(`${url}: ${repaired ? 'Camofox was being repaired by another process' : 'Camofox closed the tab'}, reading the page again`);
    // "prepare" waits for the end of the repair and checks that tabs open.
    const prep = await run(CAMOFOX, ['prepare'], { timeout: 100000, env: { ...CHILD_ENV } });
    if (!prep.failed) {
      for (const s of steps) if (!s.ok) s.reason = `${repaired ? 'Camofox repaired by another process meanwhile' : 'tab closed by Camofox meanwhile, page read again'} (${s.reason})`;
      lost = steps.length;
      ctx.httpStatus = null;
      r = await read();
    }
  }
  const current = steps.slice(lost); // only these steps say how Camofox is now
  let ssl = null;
  for (const s of steps) {
    const why = sslReason(s.reason);
    if (why) s.reason = ssl = why;
  }
  if (!r.ok && ssl) r.reason = ssl;
  if (isUrlBlocked(r.reason)) r.final = true;
  if (!r.ok && current.some((s) => /camofox_stuck/.test(s.reason || ''))) {
    markCamofoxStuck('restart failed');
  } else if (!r.ok && opts.escalate && !camofoxProbed && current.some(isTimeoutStep)) {
    // A timeout can be a slow site or a stuck browser: a test tab tells them apart (once per run).
    camofoxProbed = true;
    // 50 s: with other agents reading, the test tab is waited up to 35 s.
    const p = await run(CAMOFOX, ['probe'], { timeout: 50000, env: CHILD_ENV });
    if (p.data?.healthy !== true) markCamofoxStuck(`${new URL(url).host} timed out and a test tab did not open`);
  }
  return r;
}

// ── CloakBrowser ─────────────────────────────────────────────────────────────

function cloakNotInstalled(text) {
  const hay = String(text || '').toLowerCase();
  return hay.includes('cloakbrowser') && (hay.includes('cannot find package') || hay.includes('err_module_not_found') || hay.includes('cloak_not_installed'));
}

// cloak-fetch reports a single-URL failure as a JSON line on stderr.
function cloakStderrError(stderr) {
  const lines = String(stderr || '').split('\n').filter((l) => l.includes('"error"'));
  for (const l of lines.reverse()) {
    try { return JSON.parse(l).error.split('\n')[0]; } catch {}
  }
  return null;
}

// All URLs in one cloak-fetch process: one browser launch, a fresh context per URL.
async function processCloak(urls, opts) {
  const conc = 2;
  // Half the per-URL budget: --timeout raises it for slow pages (default 60000 → 30 s).
  const nav = Math.floor(opts.timeout / 2);
  const args = [...urls, '--format', 'readability', '--wait', String(opts.wait), '--timeout', String(nav), '--concurrency', String(conc)];
  // cloak-fetch cuts at 100000 characters by default: here the whole text is needed, to check its length and to
  // report it in "chars". The limits asked for are applied at the end, as for Camofox (see output()).
  args.push('--max-chars', String(Number.MAX_SAFE_INTEGER));
  if (opts.expr) args.push('--expr', opts.expr);
  if (opts.verbose) args.push('--verbose');
  // Only for scripts/__tests__: its pages are on this computer.
  if (process.env.BROWSER_SEARCH_TEST_UNSAFE === '1') args.push('--unsafe', '--no-rate-limit');
  const rounds = Math.ceil(urls.length / conc);
  log(`CloakBrowser: ${urls.length} URL(s)`);
  const res = await run(CLOAK, args, { timeout: rounds * (nav + 40000) + 20000 });

  let items;
  if (urls.length === 1 && res.data && !res.data.results) items = [res.data];
  else items = res.data?.results || [];

  let globalReason = null;
  if (!items.length) {
    globalReason = cloakNotInstalled(`${res.stderr} ${res.reason}`)
      ? `cloakbrowser not installed: run 'npm install' in the skill dir (${skillDir}), then 'node -e "import('cloakbrowser').then(c=>c.ensureBinary())"'`
      : (cloakStderrError(res.stderr) || res.reason || 'CloakBrowser failed');
  }

  return urls.map((url, i) => {
    const it = items[i];
    const step = { tool: 'cloak', ok: false, reason: null, elapsedMs: it?.elapsedMs ?? res.elapsedMs };
    if (!it || it.error) {
      step.reason = it?.error || globalReason;
      return { url, ok: false, content: null, chars: 0, reason: step.reason, source: 'cloak', steps: [step] };
    }
    if (it.media) {
      step.reason = mediaReason(it.media);
      return mediaResult(url, it.media, { source: 'cloak', steps: [step], ...(typeof it.httpStatus === 'number' ? { httpStatus: it.httpStatus } : {}) });
    }
    const block = interstitialReason(it.interstitial)
      || (it.challengeResolved || it.download ? null : blockReason(it.httpStatus, it.pageChars)) || wallReason(it.shortPage);
    let poor = block || (opts.expr
      ? (it.exprError ? `expression failed: ${it.exprError}`
        : it.exprEmpty ? 'expression returned nothing: check the selector, or the element is not on the page (login, age gate, consent wall)'
        : isEmptyList(it.content) && (it.httpStatus >= 400 || (it.challenge && !it.challengeResolved)) ? 'empty list on an error or challenge page' : null)
      // Text files and XML are read whole: a short one is just a short file.
      : isPoorContent(it.content, it.download || ((it.xml || it.textFile) && !(it.httpStatus >= 400)) ? 1 : opts.minChars, url));
    // With --expr any result would come from Chromium's viewer, not from the document.
    if (it.pdf && (poor || opts.expr)) {
      poor = 'PDF: CloakBrowser (Chromium) cannot read the text of a PDF; read it without --fallback, Camofox reads the whole document';
    }
    step.ok = !poor;
    step.reason = poor;
    const r = { url, ok: !poor, content: it.content || null, chars: (it.content || '').length, title: it.title || '', source: 'cloak', steps: [step] };
    if (typeof it.httpStatus === 'number') r.httpStatus = it.httpStatus;
    Object.assign(r, pageMeta(it));
    // The page never finished loading: what it showed by then was read.
    if (it.partialLoad) r.partialLoad = true;
    // Only an unresolved challenge is reported: a passed one is no news.
    if (it.challenge && !it.challengeResolved) r.challenge = { ...it.challenge, resolved: false };
    if (poor) r.reason = poor;
    else {
      if (opts.expr && isEmptyList(it.content)) addWarning(r, EMPTY_LIST_WARNING);
      if (it.httpStatus >= 400 && !it.challengeResolved) addWarning(r, httpWarning(it.httpStatus));
      if (!opts.expr && it.onlyMenu !== undefined) {
        addWarning(r, onlyMenuWarning(it.onlyMenu));
        r.weak = true;
      }
    }
    return r;
  });
}

// ── Orchestration ────────────────────────────────────────────────────────────

let overallStart = Date.now();
let results = [];

async function pool(items, n, fn) {
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
}

// Never half of a character made of two codes (an emoji): alone it is not valid text.
function cut(r, maxChars) {
  if (typeof r.content !== 'string' || r.content.length <= maxChars) return r;
  const end = /[\uD800-\uDBFF]/.test(r.content[maxChars - 1]) ? maxChars - 1 : maxChars;
  return { ...r, content: r.content.slice(0, end), truncated: true };
}

// Below this a content says nothing: with very many pages the output can go over --max-total.
const MIN_CUT = 500;

// One limit for every content, the highest that keeps the output within "max" bytes: the short pages stay whole, and the
// long ones share the room they leave. Measured on the real output: a character can take 1 to 6 bytes in the JSON.
function fit(build, max) {
  const fits = (text) => Buffer.byteLength(text) < max; // the newline at the end takes one
  const whole = build(Infinity);
  if (fits(whole)) return whole;
  let low = MIN_CUT;
  let high = max; // never fits: a character takes at least one byte
  let best = build(low);
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    const text = build(mid);
    if (fits(text)) { low = mid; best = text; } else high = mid;
  }
  return best;
}

function output(obj, { maxChars, maxTotal }) {
  const res = obj.results.map((r) => {
    const { blocked, final, weak, ...rest } = cut(r, maxChars || Infinity);
    if (rest.ok && rest.content?.includes('ref: <Node>')) addWarning(rest, 'the expression returned page elements ("ref: <Node>"): return their text instead (e.g. el.innerText)');
    return rest;
  });
  const elapsedMs = Date.now() - overallStart;
  const build = (limit) => JSON.stringify({ version: VERSION, ...obj, ...(warnings.length ? { warnings } : {}), results: res.map((r) => cut(r, limit)), elapsedMs });
  process.stdout.write(`${maxTotal ? fit(build, maxTotal) : build(Infinity)}\n`);
}

function setupSignalHandlers(opts) {
  const cleanup = () => {
    for (const child of activeChildren) {
      try { child.kill('SIGTERM'); } catch {}
    }
    const done = results.filter((r) => r && r.ok);
    if (done.length) output({ ok: true, mode: 'partial', interrupted: true, results: done }, opts);
    process.exit(130);
  };
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
}

async function main() {
  const opts = parseArgs();
  VERBOSE = opts.verbose;
  setupSignalHandlers(opts);
  overallStart = Date.now();
  results = new Array(opts.urls.length).fill(null);

  // URLs without a valid host (e.g. "http:///go/...") are reported, never loaded.
  // checked on the raw string: the URL parser reads "http:///go/x" as host "go"
  const invalid = new Set(opts.urls.filter((u) => !/^https?:\/\/[^/?#\s]/i.test(u)));
  if (invalid.size) {
    opts.urls.forEach((u, i) => {
      if (invalid.has(u)) results[i] = { url: u, ok: false, content: null, chars: 0, reason: 'invalid URL: it must be http:// or https:// followed by a host', steps: [] };
    });
  }
  await Promise.all(opts.urls.map(async (u, i) => {
    if (results[i]) return;
    // Addresses of this computer and of the local network: no browser is started for them.
    const blocked = await blockedUrl(u);
    const type = blocked ? null : await mediaType(u);
    if (blocked) results[i] = { url: u, ok: false, content: null, chars: 0, reason: blocked, steps: [] };
    else if (type) results[i] = mediaResult(u, type);
  }));
  const todo = opts.urls.map((u, i) => ({ u, i })).filter(({ i }) => !results[i]);

  if (opts.fallback) {
    if (todo.length) {
      const cloak = await processCloak(todo.map(({ u }) => u), opts);
      cloak.forEach((c, k) => { results[todo[k].i] = c; });
    }
    output({ ok: true, mode: 'fallback', results }, opts);
    return;
  }

  // Storage cleanup and browser start once, before the per-URL commands.
  if (todo.length) {
    // 100s: enough for the slowest repair (test tab 8s + browser restart + test tab 20s + container restart +
    // new browser). A healthy Camofox takes a few seconds, a container restart alone about 40.
    const prep = await run(CAMOFOX, ['prepare'], { timeout: 100000 });
    if (prep.failed) {
      log(`camofox prepare: ${prep.reason}`);
      // Camofox down or not opening tabs: every URL would wait for its own timeout.
      // The reason can carry a hint on how to fix it (e.g. a busy port): keep it whole.
      if (opts.escalate) markCamofoxStuck(String(prep.reason).split('\n')[0].slice(0, 600));
    }
  }

  if (opts.concurrency > 1) CHILD_ENV.CAMOFOX_NO_RECOVERY = '1';
  await pool(todo, opts.concurrency, async ({ u, i }) => {
    results[i] = await processCamofox(u, opts);
  });

  const toEscalate = opts.escalate
    ? todo.map(({ i }) => ({ r: results[i], i })).filter(({ r }) => r.weak || (!r.ok && !r.final && (!opts.expr || r.blocked)))
    : [];

  if (toEscalate.length) {
    log(`${toEscalate.length} URL(s) not read well by Camofox, escalating to CloakBrowser`);
    const cloak = await processCloak(toEscalate.map(({ r }) => r.url), opts);
    cloak.forEach((c, k) => {
      const { i, r } = toEscalate[k];
      const camSteps = r.steps || [];
      // A page of only menus is read, but CloakBrowser may have seen its content.
      if (r.weak) results[i] = { ...(c.ok && !c.weak ? c : r), steps: [...camSteps, ...c.steps] };
      // Keep Camofox's result if Cloak got nothing better.
      else if (c.ok || (c.chars || 0) > (r.chars || 0)) results[i] = { ...c, steps: [...camSteps, ...c.steps] };
      else results[i] = { ...r, ...(c.challenge ? { challenge: c.challenge } : {}), reason: `${r.reason}; cloak: ${c.reason}`, steps: [...camSteps, ...c.steps] };
    });
  }

  output({
    ok: true,
    mode: toEscalate.length ? 'full-auto' : 'camofox',
    ...(toEscalate.length ? { escalated: toEscalate.length } : {}),
    results,
  }, opts);
}

main().catch((err) => {
  process.stdout.write(JSON.stringify({ version: VERSION, ok: false, error: err.message }) + '\n');
  process.exit(1);
});
