// --max-chars and --max-total: how the contents are cut — the real script against a small fake Camofox.
// Run: node scripts/__tests__/output-size.test.mjs

import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../smart-extract.mjs', import.meta.url));

// The text of each page, given back as the result of --expr.
const PAGES = {
  '/short': 'A short page. '.repeat(100),
  '/long': 'A line of a long page, with "quotes".\n'.repeat(1500),
  '/longer': 'A line of a longer page.\n'.repeat(8000),
  '/chinese': '这是一个很长的页面。'.repeat(3000),
  '/emoji': '😀'.repeat(20000),
};

async function run(paths, ...flags) {
  const home = mkdtempSync(join(tmpdir(), 'bs-output-size-'));
  const tabs = new Map();
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; });
    req.on('end', () => {
      const json = (body) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body));
      const body = raw ? JSON.parse(raw) : {};
      const { pathname } = new URL(req.url, 'http://x');
      if (pathname === '/health') return json({ ok: true, browserRunning: true, browserConnected: true, activeSessions: 1, consecutiveFailures: 0 });
      if (pathname === '/tabs') {
        const tabId = `tab-${tabs.size + 1}`;
        tabs.set(tabId, new URL(body.url).pathname);
        return json({ tabId, url: body.url, httpStatus: 200 });
      }
      if (body.expression?.includes('6 * 7')) return json({ result: PAGES[tabs.get(pathname.split('/')[2])] });
      return json({ ok: true, result: body.expression?.includes('readyState') ? 'complete:500' : null });
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  // No container has this name: the real Camofox is never touched.
  const env = { ...process.env, HOME: home, USERPROFILE: home, CAMOFOX_URL: `http://127.0.0.1:${server.address().port}`, CAMOFOX_CONTAINER: 'browser-search-test-none', CAMOFOX_STORAGE_MAX_AGE_DAYS: '0' };
  const child = spawn(process.execPath, [SCRIPT, ...paths.map((p) => `https://site.invalid${p}`), '--expr', '6 * 7', '--no-escalate', ...flags], { env, windowsHide: true });
  const chunks = [];
  child.stdout.on('data', (d) => { chunks.push(d); });
  child.stderr.resume();
  await new Promise((r) => child.on('close', r));
  server.closeAllConnections();
  server.close();
  rmSync(home, { recursive: true, force: true });
  const out = Buffer.concat(chunks);
  const { results } = JSON.parse(out.toString('utf8'));
  // Whatever the cut, a content is the beginning of its page and "chars" the length of the whole page.
  results.forEach((r, i) => {
    const page = PAGES[paths[i]];
    assert.equal(r.ok, true, `${paths[i]}: ${r.reason}`);
    assert.ok(page.startsWith(r.content), `${paths[i]}: not the beginning of the page`);
    assert.equal(r.chars, page.length);
    assert.equal(r.truncated, r.content.length < page.length ? true : undefined, `${paths[i]}: truncated`);
  });
  return { bytes: out.length, results, lengths: results.map((r) => r.content.length) };
}

const TESTS = {
  'without limits nothing is cut': async () => {
    const { results, bytes } = await run(['/short', '/longer', '/chinese']);
    assert.ok(results.every((r) => !r.truncated));
    assert.ok(bytes > 200000);
  },
  '--max-total: short pages whole, long ones cut to the same length, no room wasted': async () => {
    const { results, bytes, lengths } = await run(['/long', '/short', '/longer'], '--max-total', '28000');
    assert.ok(bytes <= 28000 && bytes > 27900, `${bytes} bytes`);
    assert.ok(!results[1].truncated);
    assert.equal(lengths[0], lengths[2]);
  },
  '--max-total: bytes, not characters': async () => {
    const { bytes, lengths } = await run(['/chinese', '/emoji'], '--max-total', '28000');
    assert.ok(bytes <= 28000 && bytes > 27900, `${bytes} bytes`);
    assert.ok(lengths[0] < 14000);
  },
  '--max-total: an output already within the limit is not touched': async () => {
    const { results } = await run(['/short', '/short'], '--max-total', '28000');
    assert.ok(results.every((r) => !r.truncated));
  },
  '--max-total: with too little room every page keeps its first 500 characters': async () => {
    const { lengths } = await run(['/long', '/longer', '/short'], '--max-total', '1000');
    assert.deepEqual(lengths, [500, 500, 500]);
  },
  '--max-chars: each page, also together with --max-total': async () => {
    assert.deepEqual((await run(['/long', '/short'], '--max-chars', '5000')).lengths, [5000, 1400]);
    assert.deepEqual((await run(['/long', '/longer'], '--max-chars', '2000', '--max-total', '28000')).lengths, [2000, 2000]);
    const { bytes } = await run(['/long', '/longer', '/chinese'], '--max-chars', '9000', '--max-total', '28000');
    assert.ok(bytes <= 28000, `${bytes} bytes`);
  },
  'an emoji is never cut in half': async () => {
    assert.deepEqual((await run(['/emoji'], '--max-chars', '1001')).lengths, [1000]);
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
