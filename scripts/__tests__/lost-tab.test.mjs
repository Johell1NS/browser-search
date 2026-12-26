// Camofox closes the tabs while a page is being read — the real scripts against a small fake Camofox.
// Run: node scripts/__tests__/lost-tab.test.mjs

import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../smart-extract.mjs', import.meta.url));

// lost: how many times the tab disappears before the page can be read. Pages under /file are downloads.
async function run(path, lost, status = 410) {
  const home = mkdtempSync(join(tmpdir(), 'bs-lost-tab-'));
  const tabs = new Map();
  let opened = 0;
  let left = lost;
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; });
    req.on('end', () => {
      const json = (code, body) => res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(body));
      const gone = () => { left--; return json(status, { error: 'Tab was destroyed. Open a new tab.' }); };
      const body = raw ? JSON.parse(raw) : {};
      const { pathname } = new URL(req.url, 'http://x');
      if (pathname === '/health') return json(200, { ok: true, browserRunning: true, browserConnected: true, activeSessions: 1, consecutiveFailures: 0 });
      if (pathname === '/tabs') {
        if (body.url.includes('/file')) return json(500, { error: 'Internal server error' });
        const tabId = `tab-${tabs.size + 1}`;
        tabs.set(tabId, body.url);
        if (!body.url.includes('example.com')) opened++;
        return json(200, { tabId, url: body.url, httpStatus: 200 });
      }
      if (req.method === 'DELETE') return json(200, { ok: true });
      if (pathname.endsWith('/navigate')) return left > 0 ? gone() : json(500, { error: 'Internal server error' });
      if (pathname.endsWith('/downloads')) return json(200, { downloads: [{ filename: 'a.zip', bytes: 10 }] });
      if (body.expression?.includes('6 * 7')) return left > 0 ? gone() : json(200, { result: 42 });
      return json(200, { result: body.expression?.includes('readyState') ? 'complete:500' : null });
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  // No container has this name: the real Camofox is never touched.
  const env = { ...process.env, HOME: home, USERPROFILE: home, CAMOFOX_URL: `http://127.0.0.1:${server.address().port}`, CAMOFOX_CONTAINER: 'browser-search-test-none', CAMOFOX_STORAGE_MAX_AGE_DAYS: '0' };
  const child = spawn(process.execPath, [SCRIPT, `https://site.invalid${path}`, '--expr', '6 * 7', '--no-escalate'], { env, windowsHide: true });
  let stdout = '';
  child.stdout.on('data', (d) => { stdout += d; });
  child.stderr.resume();
  await new Promise((r) => child.on('close', r));
  server.closeAllConnections();
  server.close();
  rmSync(home, { recursive: true, force: true });
  return { result: JSON.parse(stdout).results[0], opened };
}

const TESTS = {
  'the page is read again, whatever the answer of the server': async () => {
    for (const status of [404, 410, 503]) {
      // The first reading tries twice, in two tabs: both are lost.
      const { result, opened } = await run('/page', 2, status);
      assert.equal(result.ok, true, `${status}: ${result.reason}`);
      assert.equal(result.content, '42');
      assert.equal(opened, 3);
      assert.match(result.steps[0].reason, /^tab closed by Camofox meanwhile, page read again/);
    }
  },
  'only once: a tab that always disappears is a failure': async () => {
    const { result, opened } = await run('/page', 99);
    assert.equal(result.ok, false);
    assert.equal(opened, 4);
  },
  'a page read at the first try is not read again': async () => {
    const { result, opened } = await run('/page', 0);
    assert.equal(result.content, '42');
    assert.equal(opened, 1);
  },
  'a file to download is recognized also when the test tab disappears': async () => {
    for (const lost of [0, 1, 2]) {
      const { result } = await run('/file', lost);
      assert.match(result.reason, /^file download: /, `${lost} lost`);
    }
  },
};

const results = await Promise.all(Object.entries(TESTS).map(([name, fn]) => fn().then(() => [name], (err) => [name, err])));
let failed = 0;
for (const [name, err] of results) {
  console.log(`${err ? '✗' : '✓'} ${name}${err ? `\n  ${err.message}` : ''}`);
  if (err) failed++;
}
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
