// save-images.mjs — the real command against a small fake website. CloakBrowser is really used for the refused images.
// Run: node scripts/__tests__/save-images.test.mjs

import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const file = (path) => fileURLToPath(new URL(path, import.meta.url));
const home = mkdtempSync(join(tmpdir(), 'bs-save-images-'));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAEYAAAAyCAIAAABu/zoEAAAAWElEQVR4nO3PAQ3AIADAMEAI/qUgCxNPyJ5WwTbP3uNf1uuA71kqsFRgqcBSgaUCSwWWCiwVWCqwVGCpwFKBpQJLBZYKLBVYKrBUYKnAUoGlAksFlgosFVwSKgFoKiV6MAAAAABJRU5ErkJggg==', 'base64');
const GIF = Buffer.from('R0lGODdhRgAyAIEAAMgeHgAAAAAAAAAAACwAAAAARgAyAEAIYQABCBxIsKDBgwgTKlzIsKHDhxAjSpxIsaLFixgzatzIsaPHjyBDihxJsqTJkyhTqlzJsqXLlzBjypxJs6bNmzhz6tzJs6fPn0CDCh1KtKjRo0iTKl3KtKnTp1CjSp3qMCAAOw==', 'base64');
const HTML = '<!DOCTYPE html><title>t</title><p>Page</p>';
const isBrowser = (req) => /Chrome\//.test(req.headers['user-agent'] || '');

let busy = false;
const ROUTES = {
  '/photo.jpg': (req, res) => res.writeHead(200, { 'content-type': 'image/jpeg' }).end(PNG),
  '/anim': (req, res) => res.writeHead(200, { 'content-type': 'application/octet-stream' }).end(GIF),
  '/drawing.svg': (req, res) => res.writeHead(200, { 'content-type': 'image/svg+xml' }).end('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"/>'),
  '/moved': (req, res) => res.writeHead(302, { location: '/photo.jpg' }).end(),
  '/loop': (req, res) => res.writeHead(302, { location: '/loop' }).end(),
  '/to-router': (req, res) => res.writeHead(302, { location: 'http://192.168.1.1/logo.png' }).end(),
  '/page.png': (req, res) => res.writeHead(200, { 'content-type': 'text/html' }).end(HTML),
  '/no': (req, res) => res.writeHead(404, { 'content-type': 'image/png' }).end(PNG),
  '/cut.png': (req, res) => res.writeHead(200, { 'content-type': 'image/png' }).end(PNG.subarray(0, 18)),
  // Refused to who is not a browser: shown to it, sent to it as a file, or refused to it too with a picture.
  '/protected.png': (req, res) => (isBrowser(req) ? res.writeHead(200, { 'content-type': 'image/png' }).end(PNG) : res.writeHead(403).end('no')),
  '/attachment': (req, res) => (isBrowser(req) ? res.writeHead(200, { 'content-type': 'image/png', 'content-disposition': 'attachment; filename="a.png"' }).end(PNG) : res.writeHead(403).end('no')),
  '/placeholder': (req, res) => res.writeHead(403, { 'content-type': 'image/png' }).end(PNG),
  '/limited/1.png': (req, res) => res.writeHead(isBrowser(req) ? 200 : 429, { 'content-type': 'image/png', 'retry-after': '600' }).end(isBrowser(req) ? PNG : 'wait'),
  '/limited/2.png': (req, res) => res.writeHead(200, { 'content-type': 'image/png' }).end(PNG),
  '/busy/1.png': (req, res) => { busy = !busy; return busy ? res.writeHead(429, { 'retry-after': '1' }).end() : res.writeHead(200, { 'content-type': 'image/png' }).end(PNG); },
  // Files that never end: only what is needed to refuse them is read.
  '/archive.png': (req, res) => endless(res, { 'content-type': 'image/png' }, Buffer.from('PK\x03\x04')),
  '/huge.png': (req, res) => endless(res, { 'content-type': 'image/png' }, PNG),
  '/declared.png': (req, res) => { res.writeHead(200, { 'content-type': 'image/png', 'content-length': String(50 * 1024 * 1024) }).write(PNG); },
  '/slow.png': () => {},
};
function endless(res, headers, first) {
  res.writeHead(200, headers).write(first);
  const block = Buffer.alloc(65536);
  const timer = setInterval(() => { for (let i = 0; i < 8; i++) res.write(block); }, 5);
  res.on('close', () => clearInterval(timer));
}

// Runs the command with its own website. hits: the requests received, "browser" or "plain" with their address.
async function run(paths, args = [], { env: extra = {}, node = [], host = '127.0.0.1', signalAfter } = {}) {
  const hits = [];
  const server = createServer((req, res) => {
    hits.push(`${isBrowser(req) ? 'browser' : 'plain'} ${req.url}`);
    (ROUTES[req.url.split('?')[0]] || ((q, r) => r.writeHead(404).end()))(req, res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://${host}:${server.address().port}`;
  const env = { ...process.env, HOME: home, USERPROFILE: home, TMPDIR: home, TEMP: home, TMP: home, BROWSER_SEARCH_ALLOW_LOCAL: '1', ...extra };
  // The browser of CloakBrowser is in the real home folder.
  env.CLOAKBROWSER_CACHE_DIR ??= join(homedir(), '.cloakbrowser');
  delete env.BROWSER_SEARCH_TEST_UNSAFE;
  if (!env.BROWSER_SEARCH_ALLOW_LOCAL) delete env.BROWSER_SEARCH_ALLOW_LOCAL;
  const urls = paths.map((p) => (p.startsWith('/') ? base + p : p));
  const child = spawn(process.execPath, [...node, file('../save-images.mjs'), ...urls, ...args], { env, windowsHide: true, timeout: 60000, killSignal: 'SIGKILL' });
  let stdout = '';
  child.stdout.on('data', (d) => { stdout += d; });
  child.stderr.resume();
  if (signalAfter) setTimeout(() => child.kill('SIGTERM'), signalAfter);
  const code = await new Promise((r) => child.on('close', r));
  server.closeAllConnections();
  server.close();
  return { code, out: JSON.parse(stdout), hits };
}

const TESTS = {
  'the format comes from the bytes, the files are in a new folder': async () => {
    const { code, out, hits } = await run(['/photo.jpg', '/anim', '/drawing.svg', '/moved', '/photo.jpg']);
    assert.equal(code, 0);
    assert.deepEqual([out.ok, out.saved, out.failed], [true, 4, 0]);
    assert.deepEqual(out.results.map((r) => [r.format, r.width, r.height, r.source]), [['png', 70, 50, 'direct'], ['gif', 70, 50, 'direct'], ['svg', 30, 20, 'direct'], ['png', 70, 50, 'direct']]);
    assert.deepEqual(out.results.map((r) => r.file), ['01-photo.png', '02-anim.gif', '03-drawing.svg', '04-moved.png'].map((n) => out.folder + sep + n));
    assert.deepEqual(readFileSync(out.results[0].file), PNG);
    assert.equal(out.results[0].bytes, PNG.length);
    assert.ok(out.folder.startsWith(home) && hits.every((h) => h.startsWith('plain')));
  },
  '--out: created if missing, no file is overwritten': async () => {
    const out = join(home, 'a', 'b');
    const first = await run(['/photo.jpg'], ['--out', out]);
    const second = await run(['/photo.jpg'], [`--out=${out}`]);
    assert.deepEqual([first, second].map((r) => r.out.results[0].file), [join(out, '01-photo.png'), join(out, '01-photo-2.png')]);
    writeFileSync(join(home, 'file'), 'x');
    const wrong = await run(['/photo.jpg'], ['--out', join(home, 'file')]);
    assert.equal(wrong.out.ok, false);
    assert.match(wrong.out.error, /cannot be used/);
    assert.deepEqual(wrong.hits, []);
  },
  'what is not an image is not saved': async () => {
    const dir = join(home, 'nothing');
    const { out, hits } = await run(['/no', '/archive.png', '/huge.png', '/declared.png', 'foo', 'file:///etc/hosts'], ['--out', dir, '--max-mb', '1']);
    assert.deepEqual([out.saved, out.failed], [0, 6]);
    const reasons = out.results.map((r) => r.reason);
    [/^HTTP 404$/, /^not an image \(image\/png\)/, /over the limit \(1\.\d MB, limit 1\.0 MB\)/, /over the limit \(50\.0 MB/, /^invalid URL/, /^invalid URL/].forEach((want, i) => assert.match(reasons[i], want));
    assert.deepEqual(readdirSync(dir), []);
    assert.ok(hits.every((h) => h.startsWith('plain')), 'no browser for an answer that is clear');
  },
  'refused to a plain request: CloakBrowser, in the same call': async () => {
    const { out } = await run(['/protected.png', '/attachment', '/placeholder', '/page.png', '/cut.png', '/loop']);
    const [shown, sent, picture, page, cut, loop] = out.results;
    assert.deepEqual([shown.source, shown.width, sent.source, sent.width], ['cloak', 70, 'cloak', 70], JSON.stringify(out.results));
    assert.deepEqual(readFileSync(sent.file), PNG);
    assert.equal(picture.httpStatus, 403);
    assert.match(picture.warning, /HTTP 403/);
    assert.match(page.reason, /a web page, not an image.*; cloak: .*a web page/);
    assert.match(cut.reason, /damaged or incomplete/);
    assert.match(loop.reason, /too many redirects.*; cloak: /);
    assert.deepEqual([out.saved, out.failed], [3, 3]);
  },
  'after "too many requests" no other plain request to the site': async () => {
    const { out, hits } = await run(['/limited/1.png', '/limited/2.png']);
    assert.deepEqual(out.results.map((r) => r.source), ['cloak', 'cloak'], JSON.stringify(out.results));
    assert.deepEqual(hits.filter((h) => h.startsWith('plain')), ['plain /limited/1.png']);
  },
  'a short wait asked by the site is respected': async () => {
    const { out, hits } = await run(['/busy/1.png']);
    assert.equal(out.results[0].source, 'direct', out.results[0].reason);
    assert.deepEqual(hits, ['plain /busy/1.png', 'plain /busy/1.png']);
    assert.ok(out.elapsedMs >= 1000, `${out.elapsedMs} ms`);
  },
  'no answer: it stops at --timeout': async () => {
    const { out } = await run(['/slow.png'], ['--timeout', '1000']);
    assert.match(out.results[0].reason, /^no complete answer in 1 s; cloak: /);
    assert.ok(out.elapsedMs < 20000, `${out.elapsedMs} ms`);
  },
  'local addresses are refused, also after a redirect': async () => {
    const blocked = { env: { BROWSER_SEARCH_ALLOW_LOCAL: '' } };
    const direct = await run(['/photo.jpg', 'http://192.168.1.1/logo.png', 'http://nas.local/a.jpg'], [], blocked);
    for (const r of direct.out.results) assert.match(r.reason, /^URL blocked: /);
    assert.deepEqual(direct.hits, []);
    const name = 'images.site.invalid';
    const redirect = await run(['/to-router', '/photo.jpg'], [], { env: { ...blocked.env, BROWSER_SEARCH_TEST_LOCAL_NAME: name }, node: ['--import', pathToFileURL(file('./local-host.mjs')).href], host: name });
    assert.match(redirect.out.results[0].reason, /^URL blocked: Blocked IP: 192\.168\.1\.1 \(reached by a redirect\)$/);
    assert.equal(redirect.out.results[1].ok, true, redirect.out.results[1].reason);
  },
  'wrong options: an error before anything is asked': async () => {
    for (const [args, want] of [[['--output', 'x'], /unknown option --output; the options are --out/], [['--max-mb', '5k'], /--max-mb needs a whole number/], [['--max-mb', '0'], /starts from 1/], [['--timeout', '30'], /30 seconds are 30000/], [['--out'], /--out needs a folder/]]) {
      const { code, out, hits } = await run(['/photo.jpg'], args);
      assert.deepEqual([code, out.ok, hits], [1, false, []]);
      assert.match(out.error, want);
    }
  },
};
// Windows has no SIGTERM: the process is closed at once.
if (process.platform !== 'win32') {
  TESTS['interrupted: the images already saved are in the output'] = async () => {
    const { code, out } = await run(['/photo.jpg', '/slow.png'], [], { signalAfter: 4000 });
    assert.deepEqual([code, out.interrupted, out.saved, out.failed], [130, true, 1, 1]);
    assert.ok(existsSync(out.results[0].file));
  };
}

const results = await Promise.all(Object.entries(TESTS).map(([name, fn]) => fn().then(() => [name], (err) => [name, err])));
rmSync(home, { recursive: true, force: true });
let failed = 0;
for (const [name, err] of results) {
  console.log(`${err ? '✗' : '✓'} ${name}${err ? `\n  ${err.message}` : ''}`);
  if (err) failed++;
}
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
