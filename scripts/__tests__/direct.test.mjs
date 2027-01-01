// Pages read without a browser: which ones are accepted, what their text is, and what is left to the browsers. Every page of
// pages.mjs is asked for, then the real command is run against a small fake Camofox. No website is used.
// Run: node scripts/__tests__/direct.test.mjs

import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PAGES, PARTS, contentType } from './pages.mjs';

process.env.BROWSER_SEARCH_TEST_UNSAFE = '1';
const { closeReaders, readDirect } = await import('../lib/direct.mjs');
const { readHtml } = await import('../lib/static-page.mjs');

const SCRIPT = fileURLToPath(new URL('../smart-extract.mjs', import.meta.url));
const home = mkdtempSync(join(tmpdir(), 'bs-direct-'));
const LONG = (word) => `<p>${word} ${'The level of the tank is checked every day, with care and patience. '.repeat(6)}</p>`;
const page = (body, head = '<title>Test page</title>') => `<!doctype html><html><head>${head}</head><body>${body}</body></html>`;
const ARTICLE = `<main><article><h1>Title</h1>${['ALPHA', 'BRAVO', 'CHARLIE', 'DELTA'].map(LONG).join('')}</article></main>`;

// Answers of the site that are not in pages.mjs.
const asked = [];
let together = 0;
let most = 0;
const SITE = {
  '/good': (res) => res.writeHead(200, { 'content-type': 'text/html' }).end(page(ARTICLE)),
  '/short': (res) => res.writeHead(200, { 'content-type': 'text/html' }).end(page('<h1>Hours</h1><p>From 9 to 18.</p>')),
  '/menu-word': (res) => res.writeHead(200, { 'content-type': 'text/html' }).end(page(`<nav><a href="/x">MENUWORD</a></nav>${ARTICLE}`)),
  '/forbidden': (res) => res.writeHead(403, { 'content-type': 'text/html' }).end('no'),
  '/to-local': (res) => res.writeHead(302, { location: '/secret', host: 'x' }).end(),
  '/to-router': (res) => res.writeHead(302, { location: 'http://192.168.1.1/admin' }).end(),
  '/to-loopback': (res) => res.writeHead(302, { location: `http://127.0.0.1:${port}/secret` }).end(),
  '/to-file': (res) => res.writeHead(302, { location: 'file:///etc/hostname' }).end(),
  '/secret': (res) => res.writeHead(200, { 'content-type': 'text/plain' }).end('SECRET'),
  '/slow': (res) => { together++; most = Math.max(most, together); setTimeout(() => { together--; SITE['/good'](res); }, 150); },
  '/big': (res) => { res.writeHead(200, { 'content-type': 'text/plain' }); res.on('error', () => {}); const more = () => { while (res.writable && res.write('x'.repeat(65536))); res.once('drain', more); }; more(); },
  '/binary': (res) => res.writeHead(200, { 'content-type': 'text/plain' }).end(Buffer.from([1, 0, 2, 0, 3])),
  '/unknown-encoding': (res) => res.writeHead(200, { 'content-type': 'text/plain' }).end(Buffer.from('perch\u00e9', 'latin1')),
  '/charset': (res) => res.writeHead(200, { 'content-type': 'text/html' }).end(Buffer.from(page(ARTICLE.replace('ALPHA', 'perch\u00e9'), '<meta charset="windows-1252"><title>T</title>'), 'latin1')),
  '/no-body-tag': (res) => res.writeHead(200, { 'content-type': 'text/html' }).end(`<!doctype html><html><head><title>T</title></head>${ARTICLE}</html>`),
  '/noscript-refresh': (res) => res.writeHead(200, { 'content-type': 'text/html' }).end(page(ARTICLE, '<title>T</title><noscript><meta http-equiv="refresh" content="0;url=/nojs"></noscript>')),
  '/anubis': (res) => res.writeHead(200, { 'content-type': 'text/html' }).end(page(`<script id="anubis_challenge" type="application/json">{}</script>${ARTICLE}`)),
  '/meta': (res) => res.writeHead(200, { 'content-type': 'text/html' }).end(page(ARTICLE, '<title>News</title><meta property="article:published_time" content="2026-05-04T10:00:00Z"><meta name="author" content="Ann Lee">')),
  '/deep': (res) => res.writeHead(200, { 'content-type': 'text/html' }).end(page(`${'<div>'.repeat(60000)}deep${'</div>'.repeat(60000)}${ARTICLE}`)),
};
const server = createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  asked.push(pathname);
  const name = decodeURIComponent(pathname.slice(1));
  const c = PAGES[name] || PARTS[name];
  if (!c) return (SITE[pathname] || ((r) => r.writeHead(404).end()))(res);
  if (c.reset) return req.socket.resetAndDestroy();
  res.writeHead(c.status || 200, { 'content-type': contentType(c), ...c.headers }).end(c.body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { port } = server.address();
const at = (path) => `http://127.0.0.1:${port}${path}`;

// The command, where the names of a few sites lead to the server above. opened: the addresses that Camofox was asked for.
const names = join(home, 'names.mjs');
writeFileSync(names, `import dns from 'node:dns';
import Module, { syncBuiltinESMExports } from 'node:module';
const ours = (host) => /\\.test$/.test(host);
const { lookup } = dns;
dns.lookup = (host, options, cb = options) => (ours(host) ? cb(null, options?.all ? [{ address: '127.0.0.1', family: 4 }] : '127.0.0.1', 4) : lookup(host, options, cb));
dns.promises.lookup = async () => [{ address: '93.184.216.34', family: 4 }];
syncBuiltinESMExports();
if (process.env.TEST_NO_LINKEDOM) {
  const find = Module._resolveFilename;
  Module._resolveFilename = function (name, ...rest) { if (name === 'linkedom') throw new Error('not found'); return find.call(this, name, ...rest); };
}
`);
// Two commands at a time: with all of them together a page takes longer than it is allowed to, and goes to the browser.
let free = 2;
const queue = [];
async function run(args, extra) {
  if (free) free--;
  else await new Promise((r) => queue.push(r));
  try { return await command(args, extra); } finally { if (queue.length) queue.shift()(); else free++; }
}
async function command(args, extra = {}) {
  const opened = [];
  const fake = createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; });
    req.on('end', () => {
      const json = (body) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body));
      const body = raw ? JSON.parse(raw) : {};
      const { pathname } = new URL(req.url, 'http://x');
      if (pathname === '/health') return json({ ok: true, browserRunning: true, browserConnected: true, activeSessions: 1, consecutiveFailures: 0 });
      if (pathname === '/tabs') {
        if (!body.url.includes('example.com')) opened.push(new URL(body.url).pathname);
        if (extra.TEST_TABS_FAIL && !body.url.includes('example.com')) return res.writeHead(500, { 'content-type': 'application/json' }).end('{"error":"no tab"}');
        return json({ tabId: 'tab', url: body.url, httpStatus: 200 });
      }
      if (body.expression?.includes('new Readability')) return json({ result: JSON.stringify({ pageChars: 1800, title: 'B', text: 'Read by the browser. '.repeat(80), own: 1500 }) });
      if (body.expression?.includes('6 * 7')) return json({ result: 42 });
      return json({ ok: true, result: body.expression?.includes('readyState') ? 'complete:500' : null });
    });
  });
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  // No container has this name: the real Camofox is never touched.
  const env = { ...process.env, HOME: home, USERPROFILE: home, CAMOFOX_URL: `http://127.0.0.1:${fake.address().port}`, CAMOFOX_CONTAINER: 'browser-search-test-none', CAMOFOX_STORAGE_MAX_AGE_DAYS: '0', ...extra };
  for (const name of ['BROWSER_SEARCH_TEST_UNSAFE', 'BROWSER_SEARCH_ALLOW_LOCAL']) delete env[name];
  const child = spawn(process.execPath, ['--import', pathToFileURL(names).href, SCRIPT, '--no-escalate', ...args], { env, windowsHide: true, timeout: 40000, killSignal: 'SIGKILL' });
  let stdout = '';
  child.stdout.on('data', (d) => { stdout += d; });
  child.stderr.resume();
  await new Promise((r) => child.on('close', r));
  fake.closeAllConnections();
  fake.close();
  const out = JSON.parse(stdout);
  return { out, results: out.results, opened };
}
const site = (path, name = 'site') => `http://${name}.test:${port}${path}`;

const TESTS = {
  'every page of the matrix: read without a browser only when it is complete': async () => {
    const wrong = [];
    await Promise.all(Object.entries(PAGES).map(async ([name, c]) => {
      const r = await readDirect(at(`/${name}`));
      if (r.ok !== (c.direct === true)) wrong.push(`${name}: ${r.ok ? 'read, but a browser was expected' : r.reason}`);
      if (!r.ok) return;
      const missing = (c.has || []).filter((w) => !r.text.includes(w));
      const extra = (c.hasNot || []).filter((w) => r.text.includes(w));
      if (missing.length || extra.length) wrong.push(`${name}: without ${JSON.stringify(missing)}, with ${JSON.stringify(extra)}`);
    }));
    assert.deepEqual(wrong, []);
  },
  'the extraction gives the same words as in a browser, also on the pages too short to be accepted': () => {
    const names = ['article', 'layout_spaces', 'equal_sections', 'hidden_cards', 'hidden_dialog', 'hidden_menus', 'table', 'table_empty_cells', 'lead_sections', 'hidden_tabs', 'banner_known', 'banner_unknown', 'captcha_article', 'dialog_alert', 'iframe_small'];
    for (const name of names) {
      const { text } = readHtml(PAGES[name].body, at(`/${name}`));
      assert.deepEqual(PAGES[name].has.filter((w) => !text.includes(w)), [], `${name}: missing`);
      assert.deepEqual((PAGES[name].hasNot || []).filter((w) => text.includes(w)), [], `${name}: too much`);
    }
  },
  'each page drawn by script is refused by the rule made for it': async () => {
    const why = { half_script: /^only \d+ characters of article/, list_script: /small part of the page/, root_script: /empty box \(#root\)/, only_menu: /^only \d+ characters|^no article/ };
    for (const [name, reason] of Object.entries(why)) assert.match((await readDirect(at(`/${name}`))).reason, reason, name);
  },
  'images and videos are said at once': async () => {
    assert.equal((await readDirect(at('/picture'))).media, 'image/png');
    assert.equal((await readDirect(at('/video.mp4'))).media, 'video/mp4');
  },
  'title, date and author': async () => {
    const r = await readDirect(at('/meta'));
    assert.deepEqual([r.ok, r.title, r.publishedTime, r.byline], [true, 'News', '2026-05-04T10:00:00Z', 'Ann Lee']);
  },
  'encodings: declared in the page, or unknown': async () => {
    assert.match((await readDirect(at('/charset'))).text, /perch\u00e9/);
    for (const path of ['/unknown-encoding', '/binary']) assert.match((await readDirect(at(path))).reason, /encoding/, path);
  },
  'pages without the body tag, or with a redirect only for who has no scripts': async () => {
    for (const path of ['/no-body-tag', '/noscript-refresh']) {
      const r = await readDirect(at(path));
      assert.equal(r.ok, true, `${path}: ${r.reason}`);
      assert.match(r.text, /ALPHA[^]*DELTA/);
    }
  },
  'an intermediate page is never the content': async () => {
    assert.match((await readDirect(at('/anubis'))).reason, /intermediate page/);
  },
  'the command: only the pages that need it are opened in Camofox': async () => {
    const { out, results, opened } = await run([site('/good'), site('/short', 'other'), site('/json_short')]);
    assert.equal(out.mode, 'camofox');
    assert.deepEqual(results.map((r) => [r.ok, r.source]), [[true, 'direct'], [true, 'camofox-readability'], [true, 'direct']]);
    assert.deepEqual(opened, ['/short']);
    assert.deepEqual(results[1].steps.map((s) => [s.tool, s.ok]), [['direct', false], ['camofox-readability', true]]);
    assert.equal(results[0].httpStatus, 200);
    assert.equal(results[2].content, '{"price":12,"name":"ALPHA"}');
  },
  'the command: no browser at all when none is needed': async () => {
    const { out, opened } = await run([site('/good'), site('/good', 'other')]);
    assert.equal(out.mode, 'direct', JSON.stringify(out.results.map((r) => r.steps)));
    assert.deepEqual(opened, []);
  },
  '--no-direct and --expr: always a browser': async () => {
    for (const flags of [['--no-direct'], ['--expr', '6 * 7']]) {
      const { results, opened } = await run([site('/good'), ...flags]);
      assert.match(results[0].source, /^camofox-/);
      assert.ok(results[0].steps.every((s) => s.tool !== 'direct'));
      assert.deepEqual(opened, ['/good']);
    }
  },
  '--find: the lines found, without a browser': async () => {
    const { out, results, opened } = await run([site('/good'), site('/json_short', 'other'), '--find', 'bravo', '--find', 'price', '--around', '0']);
    assert.equal(out.mode, 'direct');
    assert.deepEqual(opened, []);
    assert.match(results[0].content, /^BRAVO [^\n]+$/);
    assert.deepEqual(results.map((r) => [r.ok, r.matches, r.missing]), [[true, 1, ['price']], [true, 1, ['bravo']]]);
    assert.ok(results[0].chars > 1500, 'chars is the length of the whole text');
  },
  '--find: nothing in the text read without a browser, the browser has the last word': async () => {
    const { results, opened } = await run([site('/good'), site('/good', 'other'), site('/json_short', 'third'), '--find', 'read by the browser']);
    assert.deepEqual(opened, ['/good', '/good']);
    assert.match(results[0].content, /^Read by the browser/);
    assert.deepEqual(results[0].steps.map((s) => [s.tool, s.ok]), [['direct', false], ['camofox-readability', true]]);
    // A text file is already whole.
    assert.deepEqual([results[2].source, results[2].ok, results[2].matches, results[2].content], ['direct', true, 0, '']);
    assert.match(results[2].warning, /^nothing found with --find in the text of the page \(27 characters/);
  },
  '--find: nothing found, also with the browser': async () => {
    const { results } = await run([site('/good'), '--find', 'absent']);
    assert.deepEqual([results[0].ok, results[0].source, results[0].matches, results[0].content], [true, 'camofox-readability', 0, '']);
    assert.match(results[0].warning, /^nothing found with --find/);
  },
  '--find: the browser cannot open the page, the text read before is kept': async () => {
    const { results, opened } = await run([site('/good'), '--find', 'absent'], { TEST_TABS_FAIL: '1' });
    assert.ok(opened.includes('/good'));
    assert.deepEqual([results[0].ok, results[0].source, results[0].matches], [true, 'direct', 0]);
    assert.match(results[0].warning, /nothing found.*read only without a browser/);
  },
  '--find: an expression without end stops, and no browser tries it': async () => {
    const { results, opened } = await run([site('/good'), '--find', '(\\w+\\s?)+$1']);
    assert.deepEqual([results[0].ok, results[0].content, opened.length], [false, null, 0]);
    assert.match(results[0].reason, /^--find took more than 1 s/);
  },
  '--find with --max-chars and --max-total: the lines found are cut, not the page before looking': async () => {
    const { results } = await run([site('/good'), '--find', 'delta', '--around', '0', '--max-chars', '20']);
    assert.match(results[0].content, /^DELTA .{14}$/);
    assert.equal(results[0].truncated, true);
    const { out } = await run([site('/long'), '--find', 'tank', '--max-total', '5000']);
    assert.ok(Buffer.byteLength(JSON.stringify(out)) < 5000);
    assert.ok(out.results[0].matches > 1000 && out.results[0].truncated, JSON.stringify(out.results[0].steps));
  },
  'a site that refuses: its other pages go to the browser without asking again': async () => {
    const { results, opened } = await run([site('/forbidden', 'strict'), site('/good', 'strict'), site('/good', 'kind')]);
    assert.match(results[0].steps[0].reason, /^HTTP 403$/);
    assert.match(results[1].steps[0].reason, /^not tried: another page of the site gave HTTP 403$/);
    assert.equal(results[2].source, 'direct');
    assert.deepEqual(opened.sort(), ['/forbidden', '/good']);
  },
  'the pages of a site are asked for one at a time': async () => {
    const { results } = await run(Array.from({ length: 4 }, (_, i) => site(`/slow?n=${i}`)));
    assert.ok(results.every((r) => r.source === 'direct'));
    assert.equal(most, 1);
  },
  'a redirect to this computer or to the local network is refused, and no browser tries it': async () => {
    const before = asked.length;
    const { results, opened } = await run([site('/to-router', 'a'), site('/to-loopback', 'b'), site('/to-file', 'c')]);
    assert.match(results[0].reason, /^URL blocked: Blocked IP: 192\.168\.1\.1 \(reached by a redirect\)$/);
    assert.match(results[1].reason, /^URL blocked: Blocked IP: 127\.0\.0\.1 \(reached by a redirect\)$/);
    assert.match(results[2].reason, /^redirect to an address that is not of the web/);
    assert.ok(results.every((r) => r.ok === false && r.content === null));
    assert.deepEqual(opened, []);
    assert.ok(!asked.slice(before).includes('/secret'));
  },
  'without linkedom: text files as usual, the pages in the browser, and the remedy is said': async () => {
    const { out, results } = await run([site('/good'), site('/json_short', 'other')], { TEST_NO_LINKEDOM: '1' });
    assert.deepEqual(results.map((r) => r.source), ['camofox-readability', 'direct']);
    assert.match(out.warnings.join(), /linkedom is not installed.*npm install/);
  },
};

// It measures a time: it runs after the others, or their pages would be in the queue before its own.
const ALONE = {
  'a file without end, and a page made to block who reads it': async () => {
    const start = Date.now();
    const [big, deep] = await Promise.all([readDirect(at('/big')), readDirect(at('/deep'))]);
    assert.match(big.reason, /over 5 MB/);
    assert.ok(deep.ok || deep.reason, 'an answer, whatever it is');
    assert.ok(Date.now() - start < 14000, `${Date.now() - start} ms`);
    // The next page is read by a new thread.
    assert.equal((await readDirect(at('/good'))).ok, true);
  },
};

const only = process.argv[2];
const runAll = (tests) => Promise.all(Object.entries(tests).filter(([name]) => !only || name.includes(only)).map(async ([name, fn]) => {
  try { await fn(); return [name]; } catch (err) { return [name, err]; }
}));
const results = [...await runAll(TESTS), ...await runAll(ALONE)];
await closeReaders();
server.closeAllConnections();
server.close();
rmSync(home, { recursive: true, force: true });
let failed = 0;
for (const [name, err] of results) {
  console.log(`${err ? '✗' : '✓'} ${name}${err ? `\n  ${err.message}` : ''}`);
  if (err) failed++;
}
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
