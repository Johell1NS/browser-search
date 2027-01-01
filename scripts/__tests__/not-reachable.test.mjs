// A page that does not open: the reason must come from the error page of the browser, not from the generic 500 of the
// server. The real scripts against a small fake Camofox; the pages of a real one are in the matrix (pages.mjs).
// Run: node scripts/__tests__/not-reachable.test.mjs

import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { netError } from '../camofox/net-error.mjs';

const script = (path) => fileURLToPath(new URL(path, import.meta.url));
const SMART = script('../smart-extract.mjs');
const CAMOFOX = script('../camofox/camofox.mjs');
const SITE = 'https://site.invalid/page';
const GENERIC = { error: 'Internal server error', retryable: false };
const errorPage = (code, url = SITE) => `about:neterror?e=${code}&u=${encodeURIComponent(url)}&c=UTF-8&d=We%20can%E2%80%99t%20connect`;

// shown: address of the page that the tab shows after the failure. status: of the failure; 200 when the server takes the
// error page for the page. Returns the output of the command, and how many times the page was asked in a new tab.
async function run(args, { shown, status = 500, env: extra = {} } = {}) {
  const home = mkdtempSync(join(tmpdir(), 'bs-not-reachable-'));
  const at = new Map([['open', 'https://before.invalid/']]);
  let opened = 0;
  let early = true;
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; });
    req.on('end', () => {
      const json = (code, body) => res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(body));
      const body = raw ? JSON.parse(raw) : {};
      const { pathname } = new URL(req.url, 'http://x');
      const tabId = pathname.split('/')[2];
      if (pathname === '/health') return json(200, { ok: true, browserRunning: true, browserConnected: true, activeSessions: 1, consecutiveFailures: 0 });
      if (pathname === '/tabs') {
        const isPage = body.url === SITE;
        if (isPage) opened++;
        if (isPage && status !== 200) return json(status, GENERIC);
        const id = `tab-${at.size}`;
        at.set(id, isPage ? shown : body.url);
        return json(200, { tabId: id, url: body.url, httpStatus: 200 });
      }
      if (req.method === 'DELETE') return json(200, { ok: true });
      if (pathname.endsWith('/navigate')) { if (shown) at.set(tabId, shown); return json(status, GENERIC); }
      if (pathname.endsWith('/downloads')) return json(200, { downloads: [] });
      if (body.expression === 'document.documentURI') {
        // Just after the failure the tab is still changing page.
        if (early && status !== 200) { early = false; return json(409, { ...GENERIC, code: 'navigation_race' }); }
        return json(200, { result: at.get(tabId) });
      }
      return json(200, { result: body.expression?.includes('readyState') ? 'complete:500' : null });
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  // No container has this name: the real Camofox is never touched.
  const env = { ...process.env, HOME: home, USERPROFILE: home, CAMOFOX_URL: `http://127.0.0.1:${server.address().port}`, CAMOFOX_CONTAINER: 'browser-search-test-none', CAMOFOX_STORAGE_MAX_AGE_DAYS: '0', BROWSER_SEARCH_ALLOW_LOCAL: '', BROWSER_SEARCH_TEST_UNSAFE: '', ...extra };
  const child = spawn(process.execPath, args, { env, windowsHide: true });
  let stdout = '';
  child.stdout.on('data', (d) => { stdout += d; });
  child.stderr.resume();
  await new Promise((r) => child.on('close', r));
  server.closeAllConnections();
  server.close();
  rmSync(home, { recursive: true, force: true });
  const out = JSON.parse(stdout);
  return { out, result: out.results?.[0], opened };
}

const read = (...flags) => [SMART, SITE, '--no-direct', '--no-escalate', ...flags];
const EXPR = ['--expr', 'document.title'];

const TESTS = {
  'the address of the error page is read': () => {
    assert.match(netError(errorPage('dnsNotFound')).reason, /^site not reachable: the name site\.invalid was not found \(DNS\) \[dnsNotFound\]$/);
    assert.match(netError(errorPage('connectionFailure', 'http://site.invalid:8081/')).reason, /site\.invalid:8081 refuses the connection/);
    assert.match(netError(errorPage('aNewCode')).reason, /could not open site\.invalid \[aNewCode\]$/);
  },
  'a normal page is not an error page': () => {
    for (const uri of [SITE, 'about:blank', `${SITE}?next=about:neterror?e=dnsNotFound`, '', null, undefined]) assert.equal(netError(uri), null);
  },
  'with and without --expr, the reason is the one of the browser': async () => {
    for (const flags of [[], EXPR]) {
      const { result, opened } = await run(read(...flags), { shown: errorPage('dnsNotFound') });
      assert.equal(result.ok, false);
      assert.match(result.reason, /^site not reachable: the name site\.invalid was not found/);
      assert.equal(result.steps.length, 1);
      assert.equal(opened, 1, 'the page is not asked again in a new tab');
    }
  },
  'also when the server answers 409': async () => {
    const { result } = await run(read(...EXPR), { shown: errorPage('deniedPortAccess'), status: 409 });
    assert.match(result.reason, /^site not reachable: .*\[deniedPortAccess\]$/);
  },
  'an error page that the server takes for the page': async () => {
    for (const flags of [[], EXPR]) {
      const { result } = await run(read(...flags), { shown: errorPage('contentEncodingError'), status: 200 });
      assert.equal(result.ok, false);
      assert.match(result.reason, /^site not reachable: .*compressed/);
    }
  },
  'after a redirect, the address that failed is named': async () => {
    const { result } = await run(read(), { shown: errorPage('dnsNotFound', 'https://other.invalid/') });
    assert.match(result.reason, /the name other\.invalid was not found/);
  },
  'a redirect to the local network is refused, without saying what is there': async () => {
    const { result } = await run(read(...EXPR), { shown: errorPage('connectionFailure', 'http://192.168.1.1:8081/') });
    assert.match(result.reason, /^URL blocked: /);
    assert.doesNotMatch(result.reason, /refuses/);
  },
  'without a reason, the page is blamed and not the expression': async () => {
    for (const flags of [[], EXPR]) {
      const { result } = await run(read(...flags));
      assert.match(result.reason, /^Camofox could not open the page, and its browser gave no reason \(POST \/tabs → 500 /);
      assert.doesNotMatch(result.reason, /expression/);
    }
  },
  'tab navigate says it too': async () => {
    const { out } = await run([CAMOFOX, 'tab', 'navigate', 'open', SITE], { shown: errorPage('netReset') });
    assert.equal(out.ok, false);
    assert.match(out.error, /^site not reachable: site\.invalid closed the connection/);
  },
};

const results = await Promise.all(Object.entries(TESTS).map(async ([name, fn]) => {
  try { await fn(); return [name]; } catch (err) { return [name, err]; }
}));
let failed = 0;
for (const [name, err] of results) {
  console.log(`${err ? '✗' : '✓'} ${name}${err ? `\n  ${err.message}` : ''}`);
  if (err) failed++;
}
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
