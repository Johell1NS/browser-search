// Addresses of this computer and of the local network are never opened — the real scripts against a small fake Camofox,
// that opens whatever it is asked for, as the real one does.
// Run: node scripts/__tests__/local-address.test.mjs

import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { syncBuiltinESMExports } from 'node:module';
import dns from 'node:dns/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LOCAL = ['http://127.0.0.1:9377/health', 'http://localhost:8080/', 'http://192.168.1.1/', 'http://169.254.169.254/latest/meta-data/',
  'http://[::1]/', 'http://[::ffff:10.0.0.1]/', 'http://host.docker.internal/', 'http://router/', 'http://127.0.0.1/photo.png'];

const home = mkdtempSync(join(tmpdir(), 'bs-local-'));
// Pages under /to-... of the fake server end up at another address, as after a redirect.
const REDIRECTS = { '/to-router': 'http://192.168.1.1/admin', '/to-www': 'https://www.site.invalid/page' };

// Runs a command with its own fake server: opened has the addresses asked to Camofox, closed the tabs closed.
async function run(script, args, extra = {}) {
  const opened = [];
  const closed = [];
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; });
    req.on('end', () => {
      const json = (code, body) => res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(body));
      const body = raw ? JSON.parse(raw) : {};
      const { pathname } = new URL(req.url, 'http://x');
      if (pathname === '/health') return json(200, { ok: true, browserRunning: true, browserConnected: true, activeSessions: 1, consecutiveFailures: 0 });
      if (req.method === 'DELETE') { closed.push(pathname.split('/')[2]); return json(200, { ok: true }); }
      if (pathname === '/tabs' || pathname.endsWith('/navigate')) {
        const { pathname: page, hostname } = new URL(body.url);
        const test = hostname === 'example.com';
        if (!test) opened.push(body.url);
        return json(200, { tabId: test ? 'test' : 'page', url: REDIRECTS[page] || body.url, httpStatus: 200, navigationOk: true });
      }
      if (body.expression?.includes('readyState')) return json(200, { result: 'complete:500' });
      return json(200, { result: body.expression?.includes('6 * 7') ? 42 : null });
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  // No container has this name: the real Camofox is never touched.
  const env = { ...process.env, HOME: home, USERPROFILE: home, CAMOFOX_URL: `http://127.0.0.1:${server.address().port}`, CAMOFOX_CONTAINER: 'browser-search-test-none', CAMOFOX_STORAGE_MAX_AGE_DAYS: '0', ...extra };
  for (const name of ['BROWSER_SEARCH_TEST_UNSAFE', 'BROWSER_SEARCH_ALLOW_LOCAL']) if (!(name in extra)) delete env[name];
  const child = spawn(process.execPath, [fileURLToPath(new URL(script, import.meta.url)), ...args], { env, windowsHide: true, timeout: 20000, killSignal: 'SIGKILL' });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (d) => { stdout += d; });
  child.stderr.on('data', (d) => { stderr += d; });
  const code = await new Promise((r) => child.on('close', r));
  server.closeAllConnections();
  server.close();
  let out = null;
  try { out = JSON.parse(stdout); } catch { /* the error is on stderr */ }
  return { code, out, all: stdout + stderr, opened, closed };
}
// CloakBrowser reaches the websites through a fake proxy: the redirect is real, the network is not touched.
async function cloak(script, args) {
  const server = createServer((req, res) => {
    const { hostname, pathname } = new URL(req.url, 'http://x');
    if (REDIRECTS[pathname]) return res.writeHead(302, { location: REDIRECTS[pathname].replace('https:', 'http:') }).end();
    res.writeHead(200, { 'content-type': 'text/html' }).end(`<title>${hostname}</title><p>${`Page of ${hostname}. `.repeat(30)}</p>`);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const env = { ...process.env };
  for (const name of ['BROWSER_SEARCH_TEST_UNSAFE', 'BROWSER_SEARCH_ALLOW_LOCAL']) delete env[name];
  const file = (path) => fileURLToPath(new URL(path, import.meta.url));
  const child = spawn(process.execPath, [file(script), ...args.map((a) => (a.startsWith('../') ? file(a) : a)), '--proxy', `http://127.0.0.1:${server.address().port}`, '--no-rate-limit'],
    { cwd: home, env, windowsHide: true, timeout: 40000, killSignal: 'SIGKILL' });
  let all = '';
  child.stdout.on('data', (d) => { all += d; });
  child.stderr.on('data', (d) => { all += d; });
  await new Promise((r) => child.on('close', r));
  server.closeAllConnections();
  server.close();
  return all;
}
const smart = (args, extra) => run('../smart-extract.mjs', args, extra);
const camofox = (args, extra) => run('../camofox/camofox.mjs', args, extra);

const TESTS = {
  'smart-extract: refused before any browser starts, in every mode': async () => {
    for (const flags of [[], ['--expr', '6 * 7'], ['--fallback']]) {
      const { out, opened } = await smart([...LOCAL, ...flags]);
      assert.deepEqual(out.results.map((r) => r.url), LOCAL);
      for (const r of out.results) {
        assert.equal(r.ok, false, r.url);
        assert.match(r.reason, /^URL blocked: /, r.url);
        assert.deepEqual([r.content, r.steps], [null, []]);
      }
      assert.deepEqual(opened, []);
      assert.ok(!out.escalated);
    }
  },
  'camofox.mjs: every command that opens an address': async () => {
    const url = 'http://192.168.1.1/';
    const commands = [['readability', url], ['evaluate', url, '1'], ['snapshot', url], ['screenshot', url, join(home, 'a.png')], ['pdf', url], ['tab', 'open', url], ['tab', 'navigate', 'page', url]];
    await Promise.all(commands.map(async (args) => {
      const { all, opened } = await camofox(args);
      assert.match(all, /URL blocked: Blocked IP: 192\.168\.1\.1/, args.join(' '));
      assert.deepEqual(opened, [], args.join(' '));
    }));
  },
  'a redirect to the local network: tab closed, nothing read, no second browser': async () => {
    for (const flags of [[], ['--expr', '6 * 7']]) {
      const { out, opened, closed } = await smart(['https://site.invalid/to-router', ...flags]);
      const [r] = out.results;
      assert.equal(r.ok, false);
      assert.match(r.reason, /^URL blocked: Blocked IP: 192\.168\.1\.1 \(reached by a redirect\)$/);
      assert.equal(r.content, null);
      assert.ok(!out.escalated && r.steps.every((s) => s.tool !== 'cloak'));
      assert.deepEqual([opened.length, closed.filter((id) => id === 'page').length], [1, 1]);
    }
    const { all, closed } = await camofox(['tab', 'navigate', 'page', 'https://site.invalid/to-router']);
    assert.match(all, /reached by a redirect/);
    assert.deepEqual(closed, ['page']);
  },
  'a redirect to another website is followed': async () => {
    const { out } = await smart(['https://site.invalid/to-www', '--expr', '6 * 7']);
    assert.equal(out.results[0].ok, true, out.results[0].reason);
  },
  'CloakBrowser: same redirects, for the text and for the screenshot': async () => {
    const [text, shot, www] = await Promise.all([
      cloak('../cloak/cloak-fetch.mjs', ['http://site.invalid/to-router', '--format', 'text']),
      cloak('../cloak/cloak-script.mjs', ['--script', '../cloak/scripts/screenshot.mjs', 'http://site.invalid/to-router']),
      cloak('../cloak/cloak-fetch.mjs', ['http://site.invalid/to-www', '--format', 'text']),
    ]);
    for (const all of [text, shot]) {
      assert.match(all, /URL blocked: Blocked IP: 192\.168\.1\.1 \(reached by a redirect\)/, all.slice(0, 300));
      assert.doesNotMatch(all, /Page of 192/);
    }
    assert.ok(!readdirSync(home).some((f) => f.startsWith('cloak-shot-')));
    assert.match(www, /Page of www\.site\.invalid/, www.slice(0, 300));
  },
  'the user can allow the local addresses': async () => {
    const { out, opened } = await smart(['http://192.168.1.1/', '--expr', '6 * 7'], { BROWSER_SEARCH_ALLOW_LOCAL: '1' });
    assert.equal(out.results[0].ok, true, out.results[0].reason);
    assert.deepEqual(opened, ['http://192.168.1.1/']);
  },
  'a name of the internet that points to the local network': async () => {
    const real = dns.lookup;
    delete process.env.BROWSER_SEARCH_TEST_UNSAFE;
    delete process.env.BROWSER_SEARCH_ALLOW_LOCAL;
    const answers = { 'v4.test.invalid': { address: '192.168.1.20', family: 4 }, 'v6.test.invalid': { address: 'fd00::1', family: 6 }, 'ok.test.invalid': { address: '93.184.216.34', family: 4 } };
    dns.lookup = async (host) => [answers[host]];
    syncBuiltinESMExports();
    try {
      const { blockedUrl } = await import('../cloak/lib/url-validation.mjs');
      assert.match(await blockedUrl('https://v4.test.invalid/'), /DNS resolved to blocked IP: 192\.168\.1\.20/);
      assert.match(await blockedUrl('https://v6.test.invalid/'), /DNS resolved to blocked IP: fd00::1/);
      assert.equal(await blockedUrl('https://ok.test.invalid/'), null);
      // Without an answer the page is not kept waiting.
      dns.lookup = () => new Promise(() => {});
      syncBuiltinESMExports();
      const start = Date.now();
      assert.equal(await blockedUrl('https://slow.test.invalid/'), null);
      assert.ok(Date.now() - start < 5000);
    } finally {
      dns.lookup = real;
      syncBuiltinESMExports();
    }
  },
};

const results = await Promise.all(Object.entries(TESTS).map(([name, fn]) => fn().then(() => [name], (err) => [name, err])));
rmSync(home, { recursive: true, force: true });
let failed = 0;
for (const [name, err] of results) {
  console.log(`${err ? '✗' : '✓'} ${name}${err ? `\n  ${err.message}` : ''}`);
  if (err) failed++;
}
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
